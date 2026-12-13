import {useState,type FormEvent} from "react";
import {ArrowLeft, Bot, Send, User} from "lucide-react";
import {Link} from "react-router-dom";
import {conversationApi, lifecycleApi, type LifecycleExplanationRecord} from "../api/client";
import {useAuth} from "../auth/AuthContext";

type Message={role:"user"|"assistant";content:string};
export function AssistantPage(){
  const {token}=useAuth();
  const [conversationId,setConversationId]=useState<string|null>(null);
  const [messages,setMessages]=useState<Message[]>([]);
  const [question,setQuestion]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [assessmentId,setAssessmentId]=useState("");
  const [explanation,setExplanation]=useState<LifecycleExplanationRecord|null>(null);
  const [loadingExplanation,setLoadingExplanation]=useState(false);
  const [explanationError,setExplanationError]=useState("");
  async function submit(event:FormEvent){
    event.preventDefault();
    const text=question.trim();
    if(!text||!token||busy)return;
    setBusy(true);setError("");setQuestion("");
    try{
      const id=conversationId??(await conversationApi.create(token)).conversationId;
      setConversationId(id);
      const response=await conversationApi.ask(id,text,token);
      setMessages(current=>[...current,{role:"user",content:text},{role:"assistant",content:response.answer}]);
    }catch(reason){
      setQuestion(text);
      setError(reason instanceof Error?reason.message:"The assistant could not complete your request. Please try again.");
    }finally{setBusy(false);}
  }
  async function explainAssessment(event:FormEvent){
    event.preventDefault();
    if(!token||!assessmentId.trim()||loadingExplanation)return;
    setLoadingExplanation(true);setExplanationError("");setExplanation(null);
    try{
      setExplanation(await lifecycleApi.explain(assessmentId.trim(),token));
    }catch(reason){
      setExplanationError(reason instanceof Error?reason.message:"Unable to get an authorised lifecycle explanation.");
    }finally{setLoadingExplanation(false);}
  }
  return <section className="assistant-page">
    <Link className="back-link" to="/"><ArrowLeft size={16}/> Dashboard</Link>
    <header className="feature-heading"><div><p className="eyebrow">CUSTOMER WORKSPACE</p><h1>FixForward assistant</h1><p>Ask a question and continue the conversation using your authenticated customer session.</p></div></header>
    <div className="assistant-disclaimer" role="note"><Bot size={18}/><p>AI responses are informational and may be incomplete. Verify safety-critical advice with a qualified technician. The assistant cannot approve warranty claims or perform service actions.</p></div>
    <div className="assistant-transcript" aria-live="polite">
      {messages.length===0?<div className="assistant-empty"><span><Bot size={24}/></span><h2>How can I help?</h2><p>Ask about appliance care, repair options or your FixForward journey.</p></div>:messages.map((message,index)=><article className={`assistant-message ${message.role}`} key={index}><span className="assistant-avatar">{message.role==="user"?<User size={17}/>:<Bot size={17}/>}</span><div><strong>{message.role==="user"?"You":"FixForward assistant"}</strong><p>{message.content}</p></div></article>)}
      {busy&&<p className="assistant-pending" role="status">The assistant is preparing a response…</p>}
    </div>
    {error&&<div className="alert" role="alert">{error}</div>}
    <form className="assistant-composer" onSubmit={submit}>
      <label htmlFor="assistant-question">Your question</label>
      <textarea id="assistant-question" rows={3} maxLength={2000} value={question} onChange={event=>setQuestion(event.target.value)} placeholder="What would you like to know?" disabled={busy}/>
      <div className="assistant-composer-footer"><small>{question.length}/2000</small><button className="primary-button" type="submit" disabled={busy||!question.trim()||!token}>{busy?"Sending…":<><Send size={15}/> Send question</>}</button></div>
    </form>
    <section className="panel lifecycle-form-panel">
      <p className="eyebrow">AUTHORISED CONTEXT</p>
      <h2>Explain a lifecycle assessment</h2>
      <form className="product-form" onSubmit={explainAssessment}>
        <label>Lifecycle assessment ID
          <input required value={assessmentId} onChange={event=>setAssessmentId(event.target.value)}
            placeholder="Assessment UUID"/>
        </label>
        <button className="primary-button" disabled={loadingExplanation||!assessmentId.trim()||!token}>
          {loadingExplanation?"Requesting explanation…":"Explain assessment"}
        </button>
      </form>
      {explanationError&&<div className="alert" role="alert">{explanationError}</div>}
      <p className="muted">Use the assessment ID shown after a lifecycle calculation or from a saved assessment link.</p>
      {explanation&&<div className="ai-explanation">
        <h3>Assessment guidance</h3>
        <p>{explanation.summary}</p>
        {explanation.optionExplanations.map(item=>
          <p key={item.type}><strong>{item.type.replaceAll("_"," ")}:</strong> {item.explanation}</p>)}
        {explanation.limitations.map((item,index)=><p className="muted" key={index}>{item}</p>)}
        <small>{explanation.disclaimer}</small>
      </div>}
    </section>
  </section>;
}
