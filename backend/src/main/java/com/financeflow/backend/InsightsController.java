package com.financeflow.backend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;

/** Local portfolio app bridge: run a fixed Python module, never user-provided shell commands. */
@RestController
@RequestMapping("/api/insights")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"})
public class InsightsController {
    private final ObjectMapper mapper;
    private final Path root;
    private final String python, jdbcUrl, dbUser, dbPassword;
    private final ReentrantLock refreshLock = new ReentrantLock();

    public InsightsController(ObjectMapper mapper,
                              @Value("${financeflow.root:}") String configuredRoot,
                              @Value("${financeflow.python:}") String configuredPython,
                              @Value("${spring.datasource.url}") String jdbcUrl,
                              @Value("${spring.datasource.username}") String dbUser,
                              @Value("${spring.datasource.password}") String dbPassword) {
        this.mapper = mapper;
        Path cwd=Path.of("").toAbsolutePath().normalize();
        this.root = configuredRoot.isBlank()
                ? (Files.isDirectory(cwd.resolve("analytics")) ? cwd : cwd.resolve("..").normalize())
                : Path.of(configuredRoot).toAbsolutePath().normalize();
        this.python = configuredPython.isBlank()
                ? (System.getProperty("os.name").toLowerCase().contains("win") ? "py" : "python3")
                : configuredPython;
        this.jdbcUrl=jdbcUrl; this.dbUser=dbUser; this.dbPassword=dbPassword;
    }

    private Path reportFile() { return root.resolve("reports/analytics/insights.json"); }

    @GetMapping
    public Map<String,Object> snapshot() {
        Path file=reportFile();
        if(!Files.isRegularFile(file)) return Map.of("status","missing");
        try {
            JsonNode report=mapper.readTree(file.toFile());
            if(report==null || !report.isObject() || !report.hasNonNull("generated_at")
                    || !report.hasNonNull("current_month") || !report.hasNonNull("forecast")
                    || !report.hasNonNull("data_quality") || !report.path("budget_risk").isArray()
                    || !report.path("anomalies").isArray()) {
                throw new IOException("Invalid report structure");
            }
            return Map.of("status","ready","report",report);
        } catch(IOException e) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "The saved analytics report is unreadable. Generate a fresh report.");
        }
    }

    /** Resolve exactly the same PostgreSQL database used by Spring Boot. */
    private void configureDatabase(ProcessBuilder builder) {
        try {
            if(!jdbcUrl.startsWith("jdbc:postgresql://")) throw new IllegalArgumentException();
            URI url=URI.create(jdbcUrl.substring(5));
            if(url.getHost()==null || url.getPath()==null || url.getPath().length()<2
                    || url.getRawQuery()!=null || url.getUserInfo()!=null) throw new IllegalArgumentException();
            var env=builder.environment();
            env.put("DB_HOST",url.getHost());
            env.put("DB_PORT",Integer.toString(url.getPort()==-1?5432:url.getPort()));
            env.put("DB_NAME",url.getPath().substring(1));
            env.put("DB_USER",dbUser);
            env.put("DB_PASSWORD",dbPassword);
            // Child only receives credentials via its process environment, never arguments or logs.
            env.put("PYTHONUNBUFFERED","1");
        } catch(IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Insights requires a standard PostgreSQL JDBC URL, e.g. jdbc:postgresql://localhost:5432/financeflow.");
        }
    }

    @PostMapping("/refresh")
    public Map<String,Object> refresh() {
        if(!refreshLock.tryLock()) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Analytics is already running. Wait for it to finish, then reload.");
        Process child=null;
        try {
            Path analytics=root.resolve("analytics");
            if(!Files.isRegularFile(analytics.resolve("financeflow_analytics.py")))
                throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Analytics module not found. Extract Phase 4 into the FinanceFlow project root.");
            ProcessBuilder builder=new ProcessBuilder(python,"-m","financeflow_analytics","--output",
                    root.resolve("reports/analytics").toString());
            builder.directory(analytics.toFile());
            builder.redirectErrorStream(true);
            // Never return raw Python logs, which may contain local database information.
            builder.redirectOutput(ProcessBuilder.Redirect.DISCARD);
            configureDatabase(builder);
            child=builder.start();
            child.getOutputStream().close();
            if(!child.waitFor(90,TimeUnit.SECONDS)) {
                child.destroyForcibly();
                throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT,
                        "Analytics took too long. Try again or run run-analytics.cmd to diagnose.");
            }
            if(child.exitValue()!=0) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "The Python analytics script failed. Run run-analytics.cmd in the analytics folder for details.");
            Map<String,Object> result=snapshot();
            if(!"ready".equals(result.get("status"))) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Analytics finished but no report was produced.");
            return result;
        } catch(IOException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Could not launch Python. Verify py works and the analytics dependencies are installed.");
        } catch(InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Analytics was interrupted.");
        } finally {
            if(child!=null && child.isAlive()) child.destroyForcibly();
            refreshLock.unlock();
        }
    }
}
