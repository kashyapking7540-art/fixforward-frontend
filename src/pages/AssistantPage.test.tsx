import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {MemoryRouter} from "react-router-dom";
import {AssistantPage} from "./AssistantPage";
import {conversationApi,lifecycleApi} from "../api/client";

vi.mock("../auth/AuthContext",()=>({useAuth:()=>({token:"customer-test-token"})}));
vi.mock("../api/client",async()=>{
  const actual=await vi.importActual<typeof import("../api/client")>("../api/client");
  return {
    ...actual,
    conversationApi:{create:vi.fn(),ask:vi.fn()},
    lifecycleApi:{...actual.lifecycleApi,explain:vi.fn()}
  };
});
const api=vi.mocked(conversationApi);
const lifecycle=vi.mocked(lifecycleApi);
function renderPage(){return render(<MemoryRouter><AssistantPage/></MemoryRouter>);}
describe("customer AI assistant",()=>{
  beforeEach(()=>vi.clearAllMocks());
  afterEach(()=>cleanup());
  it("creates an owner-scoped conversation and displays the backend answer",async()=>{
    api.create.mockResolvedValue({conversationId:"conversation-1"});
    api.ask.mockResolvedValue({conversationId:"conversation-1",answer:"Clean the drain filter regularly."});
    renderPage();
    fireEvent.change(screen.getByLabelText("Your question"),{target:{value:"How do I maintain my washer?"}});
    fireEvent.click(screen.getByRole("button",{name:"Send question"}));
    expect(await screen.findByText("Clean the drain filter regularly.")).toBeInTheDocument();
    expect(api.create).toHaveBeenCalledWith("customer-test-token");
    expect(api.ask).toHaveBeenCalledWith("conversation-1","How do I maintain my washer?","customer-test-token");
  });
  it("reuses the same conversation for follow-up questions",async()=>{
    api.create.mockResolvedValue({conversationId:"conversation-2"});
    api.ask.mockResolvedValue({conversationId:"conversation-2",answer:"First answer."});
    renderPage();
    fireEvent.change(screen.getByLabelText("Your question"),{target:{value:"First question"}});
    fireEvent.click(screen.getByRole("button",{name:"Send question"}));
    expect(await screen.findByText("First answer.")).toBeInTheDocument();
    api.ask.mockResolvedValue({conversationId:"conversation-2",answer:"Follow-up answer."});
    fireEvent.change(screen.getByLabelText("Your question"),{target:{value:"Follow-up question"}});
    fireEvent.click(screen.getByRole("button",{name:"Send question"}));
    expect(await screen.findByText("Follow-up answer.")).toBeInTheDocument();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.ask).toHaveBeenLastCalledWith("conversation-2","Follow-up question","customer-test-token");
  });
  it("shows backend errors and preserves the unsent question",async()=>{
    api.create.mockRejectedValue(new Error("AI Service unavailable"));
    renderPage();
    fireEvent.change(screen.getByLabelText("Your question"),{target:{value:"Help me"}});
    fireEvent.click(screen.getByRole("button",{name:"Send question"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("AI Service unavailable");
    expect(screen.getByLabelText("Your question")).toHaveValue("Help me");
  });
  it("explains only a customer-owned lifecycle assessment",async()=>{
    lifecycle.explain.mockResolvedValue({
      summary:"The options have different evidence profiles.",
      optionExplanations:[{type:"REPAIR",explanation:"Repair has sourced evidence."}],
      limitations:["No market demand check."],
      disclaimer:"Advisory only."
    });
    renderPage();
    const input=screen.getByLabelText("Lifecycle assessment ID");
    fireEvent.change(input,{target:{value:"assessment-1"}});
    fireEvent.click(screen.getByRole("button",{name:"Explain assessment"}));
    expect(await screen.findByText("The options have different evidence profiles.")).toBeInTheDocument();
    expect(lifecycle.explain).toHaveBeenCalledWith("assessment-1","customer-test-token");
  });

  it("shows a safe error when the authorised explanation is unavailable",async()=>{
    lifecycle.explain.mockRejectedValue(new Error("AI explanation is currently unavailable"));
    renderPage();
    fireEvent.change(screen.getByLabelText("Lifecycle assessment ID"),{target:{value:"assessment-2"}});
    fireEvent.click(screen.getByRole("button",{name:"Explain assessment"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("AI explanation is currently unavailable");
  });
});
