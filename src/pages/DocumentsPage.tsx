import {useCallback,useEffect,useState,type FormEvent} from "react";
import {documentApi,productApi,type DocumentRecord,type DocumentStructuredExtraction,type DocumentType,type ProductRecord} from "../api/client";
import {useAuth} from "../auth/AuthContext";

const documentTypes:DocumentType[]=["INVOICE","WARRANTY","USER_MANUAL","SERVICE_RECORD","REPAIR_PHOTO","REPAIR_VIDEO","OTHER"];

function valuesForReview(extraction:DocumentStructuredExtraction) {
  return Object.fromEntries(Object.entries(extraction.fields).map(([key,field])=>[key,field?.value??null]));
}

export function DocumentsPage() {
  const {token}=useAuth();
  const [documents,setDocuments]=useState<DocumentRecord[]>([]);
  const [products,setProducts]=useState<ProductRecord[]>([]);
  const [file,setFile]=useState<File|null>(null);
  const [documentType,setDocumentType]=useState<DocumentType>("INVOICE");
  const [productId,setProductId]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [workingId,setWorkingId]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [extraction,setExtraction]=useState<DocumentStructuredExtraction|null>(null);
  const [reviewJson,setReviewJson]=useState("");
  const [reviewDocumentId,setReviewDocumentId]=useState("");

  const load=useCallback(async()=>{
    if(!token)return;
    setLoading(true);setError("");
    try{
      const result=await documentApi.list(token);
      setDocuments(result);
    }catch(e){setError(e instanceof Error?e.message:"Unable to load your documents.");}
    try{setProducts(await productApi.list(token));}catch{/* Product selection is optional for document upload. */}
    finally{setLoading(false);}
  },[token]);

  useEffect(()=>{void load();},[load]);

  async function upload(event:FormEvent){
    event.preventDefault();if(!token||!file)return;
    setSaving(true);setError("");setNotice("");setExtraction(null);setReviewDocumentId("");
    try{
      const created=await documentApi.upload(file,documentType,token,productId||undefined);
      setNotice("Document uploaded. The Document Service confirmed "+created.originalFileName+".");
      setFile(null);
      const input=document.querySelector<HTMLInputElement>("#document-file");
      if(input)input.value="";
      await load();
    }catch(e){setError(e instanceof Error?e.message:"Unable to upload this document.");}
    finally{setSaving(false);}
  }

  async function extract(document:DocumentRecord){
    if(!token)return;
    setWorkingId(document.id);setError("");setNotice("");setExtraction(null);setReviewDocumentId("");
    try{
      if(document.documentType==="INVOICE")await documentApi.extractInvoiceText(document.id,token);
      else if(document.documentType==="WARRANTY")await documentApi.extractWarrantyText(document.id,token);
      else throw new Error("Structured extraction is available only for invoices and warranties.");
      const result=await documentApi.extractStructured(document.id,token);
      setExtraction(result);setReviewDocumentId(document.id);
      setReviewJson(JSON.stringify(valuesForReview(result),null,2));
      setNotice("AI extraction is ready for your review. It is not confirmed product data.");
      await load();
    }catch(e){setError(e instanceof Error?e.message:"Unable to extract document information.");}
    finally{setWorkingId("");}
  }

  async function confirm(){
    if(!token||!reviewDocumentId)return;
    setError("");setNotice("");
    let fields:Record<string,string|number|null>;
    try{
      const parsed:unknown=JSON.parse(reviewJson);
      if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error("Enter a JSON object of reviewed field values.");
      fields=parsed as Record<string,string|number|null>;
      for(const value of Object.values(fields)){
        if(value!==null&&typeof value!=="string"&&typeof value!=="number")throw new Error("Each confirmed field must be text, a number, or null.");
      }
    }catch(e){setError(e instanceof Error?e.message:"The reviewed fields are not valid JSON.");return;}
    setSaving(true);
    try{
      const result=await documentApi.confirm(reviewDocumentId,fields,token);
      setNotice("Your reviewed information has been confirmed by Document Service.");
      setExtraction(null);setReviewDocumentId("");setReviewJson("");
      await load();
      void result;
    }catch(e){setError(e instanceof Error?e.message:"Unable to confirm these extracted fields.");}
    finally{setSaving(false);}
  }

  async function download(record:DocumentRecord){
    if(!token)return;
    setError("");setNotice("");
    try{
      const result=await documentApi.download(record.id,token);
      const url=URL.createObjectURL(result.blob);
      const link=document.createElement("a");
      link.href=url;
      link.download=result.filename;
      link.click();
      URL.revokeObjectURL(url);
      setNotice("Document download started.");
    }catch(e){setError(e instanceof Error?e.message:"Unable to download this document.");}
  }

  return <section className="feature-page">
    <p className="eyebrow">DOCUMENT WORKSPACE</p>
    <div className="feature-heading"><div><h1>Documents</h1><p>Upload invoices and warranties, review AI-extracted information and confirm only what you approve.</p></div><button className="secondary-button" onClick={()=>void load()} disabled={loading}>Refresh</button></div>
    {error&&<div className="alert" role="alert">{error}</div>}
    {notice&&<div className="success-alert" role="status">{notice}</div>}
    <div className="product-workspace">
      <section className="panel">
        <p className="eyebrow">PRIVATE DOCUMENT STORAGE</p><h2>Upload a document</h2>
        <form className="product-form" onSubmit={upload}>
          <label>Document type<select value={documentType} onChange={e=>setDocumentType(e.target.value as DocumentType)}>{documentTypes.map(type=><option value={type} key={type}>{type.replaceAll("_"," ")}</option>)}</select></label>
          <label>Related product <span className="muted">(optional)</span><select value={productId} onChange={e=>setProductId(e.target.value)}><option value="">No product reference</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} · {p.serialNumber}</option>)}</select></label>
          <label>File<input id="document-file" type="file" accept=".pdf,.jpg,.jpeg,.png,.mp4,.txt" required onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
          {file&&<p className="muted">Selected: {file.name} · {(file.size/1024/1024).toFixed(2)} MiB. The service enforces file signatures and document-type size limits.</p>}
          <button className="primary-button" disabled={saving||!file}>{saving?"Uploading…":"Upload document"}</button>
        </form>
      </section>
      <section className="panel">
        <p className="eyebrow">YOUR DOCUMENTS</p><h2>Document library</h2>
        {loading?<p className="muted">Loading documents…</p>:documents.length===0?<div className="empty-state compact"><h3>No documents uploaded</h3><p>Uploaded documents will appear here after the service confirms storage and metadata.</p></div>:
        <div className="document-list">{documents.map(doc=><article className="document-card" key={doc.id}>
          <div><h3>{doc.originalFileName}</h3><p>{doc.documentType.replaceAll("_"," ")} · {doc.uploadStatus}</p><small>OCR: {doc.ocrStatus} · Extraction: {doc.extractionStatus}</small></div>
          {(doc.documentType==="INVOICE"||doc.documentType==="WARRANTY")&&doc.uploadStatus==="COMPLETED"&&doc.extractionStatus!=="CONFIRMED"&&
            <button className="secondary-button" disabled={workingId===doc.id} onClick={()=>void extract(doc)}>{workingId===doc.id?"Processing…":"Extract details"}</button>}
          {doc.uploadStatus==="COMPLETED"&&
            <button className="text-button" onClick={()=>void download(doc)}>Download</button>}
        </article>)}</div>}
      </section>
    </div>
    {extraction&&<section className="panel passport-panel">
      <p className="eyebrow">CUSTOMER REVIEW REQUIRED</p><h2>Review extracted information</h2>
      <p className="muted">AI output is advisory and may be incomplete. Review the values and evidence below, correct the JSON values if needed, then confirm. Nothing is treated as verified until you confirm it.</p>
      <div className="extraction-evidence">{Object.entries(extraction.fields).map(([key,field])=><article key={key}><strong>{key}</strong><span>{field?.value===null||field?.value===undefined?"Not extracted":String(field.value)}</span><small>{field?.evidence||"No evidence provided"}{field?.confidence!==null&&field?.confidence!==undefined?" · confidence "+field.confidence:""}</small></article>)}</div>
      <label className="review-json-label">Edit and confirm field values<textarea className="review-json" rows={12} value={reviewJson} onChange={e=>setReviewJson(e.target.value)}/></label>
      <button className="primary-button" disabled={saving} onClick={()=>void confirm()}>{saving?"Confirming…":"Confirm reviewed information"}</button>
    </section>}
    <p className="muted document-boundary">Documents are private and owner-scoped. Product ownership is not validated by Document Service when an optional product reference is uploaded; Repair Request Service independently verifies product ownership before accepting repair requests.</p>
  </section>;
}
