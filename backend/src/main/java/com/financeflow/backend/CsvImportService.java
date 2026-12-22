package com.financeflow.backend;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CsvImportService {
    static final List<String> HEADER=List.of("date","description","amount","account","category","direction");
    static final int MAX_ROWS=1000;
    private final AccountRepository accounts;
    private final CategoryRepository categories;
    private final TransactionRepository transactions;
    CsvImportService(AccountRepository accounts,CategoryRepository categories,TransactionRepository transactions){
        this.accounts=accounts;this.categories=categories;this.transactions=transactions;
    }
    public record RowResult(int record,String date,String description,String amount,String account,String category,
                            String direction,String status,String message){}
    public record ImportResult(String status,int totalRows,int readyRows,int duplicateRows,int invalidRows,int importedRows,List<RowResult> rows){}
    record Key(LocalDate date,String description,BigDecimal amount,Long account,Long category){}
    record Candidate(FinancialTransaction transaction,Key key,RowResult result){}

    /** Strict comma-separated records with RFC-style double quotes, including escaped quotation marks. */
    static List<List<String>> parse(String text){
        if(text.startsWith("\uFEFF"))text=text.substring(1);
        List<List<String>> records=new ArrayList<>();
        List<String> row=new ArrayList<>();StringBuilder field=new StringBuilder();
        boolean quoted=false,closed=false,atStart=true;
        for(int i=0;i<text.length();i++){
            char ch=text.charAt(i);
            if(ch=='\0')throw FinanceService.bad("CSV contains a null character");
            if(quoted){
                if(ch=='"'){
                    if(i+1<text.length()&&text.charAt(i+1)=='"'){field.append('"');i++;}
                    else{quoted=false;closed=true;}
                }else field.append(ch);
            }else if(ch==',' || ch=='\r' || ch=='\n'){
                row.add(field.toString());field.setLength(0);closed=false;atStart=true;
                if(ch!=','){
                    if(ch=='\r'&&i+1<text.length()&&text.charAt(i+1)=='\n')i++;
                    addRecord(records,row);row=new ArrayList<>();
                }
            }else if(ch=='"'&&atStart&&!closed){
                quoted=true;atStart=false;
            }else{
                if(closed||ch=='"')throw FinanceService.bad("Malformed CSV quoting at record "+(records.size()+1));
                field.append(ch);atStart=false;
            }
        }
        if(quoted)throw FinanceService.bad("Unclosed quoted field in CSV");
        if(!row.isEmpty()||field.length()>0||closed){row.add(field.toString());addRecord(records,row);}
        if(records.isEmpty())throw FinanceService.bad("CSV is empty");
        return records;
    }
    private static void addRecord(List<List<String>> records,List<String> row){
        if(row.size()==1&&row.getFirst().isBlank())return;
        records.add(List.copyOf(row));
        if(records.size()>MAX_ROWS+1)throw FinanceService.bad("Maximum 1,000 data records per upload");
    }
    private static String cell(List<String> values,int i){return i<values.size()?values.get(i).trim():"";}
    private static RowResult result(int n,List<String> values,String status,String msg){
        return new RowResult(n,cell(values,0),cell(values,1),cell(values,2),cell(values,3),cell(values,4),cell(values,5),status,msg);
    }
    private static Key key(FinancialTransaction t){
        return new Key(t.date,t.description,t.amount.setScale(2),t.account.id,t.category.id);
    }
    @Transactional
    public ImportResult process(String csv,boolean preview){
        List<List<String>> rows=parse(csv);
        if(!rows.getFirst().stream().map(String::trim).map(s->s.toLowerCase(Locale.ROOT)).toList().equals(HEADER))
            throw FinanceService.bad("Expected header: date,description,amount,account,category,direction");
        if(rows.size()==1)throw FinanceService.bad("CSV has a header but no transactions");
        Map<String,Account> accountMap=accounts.findAll().stream().collect(Collectors.toMap(a->a.name,a->a));
        Map<String,Category> categoryMap=categories.findAll().stream().collect(Collectors.toMap(c->c.name+"\u0001"+c.direction.name(),c->c));
        List<RowResult> results=new ArrayList<>();List<Candidate> candidates=new ArrayList<>();
        for(int i=1;i<rows.size();i++){
            List<String> v=rows.get(i);int n=i+1;
            if(v.size()!=HEADER.size()){results.add(result(n,v,"INVALID","Expected six columns"));continue;}
            List<String> errors=new ArrayList<>();
            LocalDate date=null;BigDecimal amount=null;
            try{
                String value=cell(v,0);
                if(!value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))throw new IllegalArgumentException();
                date=LocalDate.parse(value);
                if(date.getYear()<1||date.isAfter(LocalDate.now()))throw new IllegalArgumentException();
            }catch(Exception e){errors.add("Date must be YYYY-MM-DD and not in the future");}
            try{
                String value=cell(v,2);
                if(!value.matches("[0-9]{1,13}(\\.[0-9]{1,2})?"))throw new IllegalArgumentException();
                amount=new BigDecimal(value).setScale(2);
                if(amount.signum()<=0)throw new IllegalArgumentException();
            }catch(Exception e){errors.add("Amount must be positive USD, with at most two decimal places");}
            String description=cell(v,1);
            if(description.isBlank()||description.length()>150)errors.add("Description must contain 1–150 characters");
            Account a=accountMap.get(cell(v,3));
            if(a==null)errors.add("Account name not found");
            Direction d=null;
            try{d=Direction.valueOf(cell(v,5).toUpperCase(Locale.ROOT));}catch(Exception e){errors.add("Direction must be INCOME or EXPENSE");}
            Category c=d==null?null:categoryMap.get(cell(v,4)+"\u0001"+d.name());
            if(d!=null&&c==null)errors.add("Category name or direction not found");
            if(!errors.isEmpty()){results.add(result(n,v,"INVALID",String.join("; ",errors)));continue;}
            FinancialTransaction t=new FinancialTransaction(date,amount,description,a,c);
            candidates.add(new Candidate(t,key(t),result(n,v,"READY","Valid")));
        }
        Set<Key> existing=new HashSet<>();
        if(!candidates.isEmpty()){
            LocalDate min=candidates.stream().map(x->x.transaction.date).min(LocalDate::compareTo).orElseThrow();
            LocalDate max=candidates.stream().map(x->x.transaction.date).max(LocalDate::compareTo).orElseThrow();
            transactions.findByDateBetween(min,max).forEach(t->existing.add(key(t)));
        }
        List<FinancialTransaction> toSave=new ArrayList<>();
        int duplicates=0;
        for(Candidate c:candidates){
            RowResult r=c.result;
            if(!existing.add(c.key)){
                duplicates++;
                results.add(new RowResult(r.record,r.date,r.description,r.amount,r.account,r.category,r.direction,"DUPLICATE","Exact matching record already exists or appears earlier in this file"));
            }else{toSave.add(c.transaction);results.add(r);}
        }
        results.sort(Comparator.comparingInt(RowResult::record));
        int invalid=rows.size()-1-candidates.size();
        int imported=0;String status="PREVIEW";
        if(!preview){
            if(invalid>0)status="BLOCKED";
            else{
                transactions.saveAll(toSave);
                imported=toSave.size();status="IMPORTED";
            }
        }
        return new ImportResult(status,rows.size()-1,toSave.size(),duplicates,invalid,imported,List.copyOf(results));
    }
}
