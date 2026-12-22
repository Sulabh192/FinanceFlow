package com.financeflow.backend;

import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.*;
import org.springframework.http.MediaType;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@RestController
@RequestMapping("/api/imports")
@CrossOrigin(origins={"http://localhost:5173","http://127.0.0.1:5173"})
public class CsvImportController {
    private final CsvImportService service;
    CsvImportController(CsvImportService service){this.service=service;}

    // Serialize imports in this single-instance local app to stop concurrent duplicate uploads.
    @PostMapping(value="/transactions",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    public synchronized CsvImportService.ImportResult transactions(@RequestPart("file") MultipartFile file,
                @RequestParam(defaultValue="true") boolean preview){
        if(file.isEmpty())throw FinanceService.bad("Choose a nonempty CSV file");
        if(file.getSize()>1_000_000)throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"CSV must be at most 1 MB");
        try{
            String content=StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(file.getBytes())).toString();
            return service.process(content,preview);
        }catch(CharacterCodingException e){throw FinanceService.bad("Save your CSV as UTF-8 and try again");}
        catch(IOException e){throw FinanceService.bad("Unable to read the CSV file");}
    }
}
