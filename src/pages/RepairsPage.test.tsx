import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {RepairsPage} from "./RepairsPage";
import {bookingJobApi,documentApi,productApi,repairApi} from "../api/client";

vi.mock("../auth/AuthContext",()=>({useAuth:()=>({token:"customer-test-token"})}));
vi.mock("../api/client",async()=>{
  const actual=await vi.importActual<typeof import("../api/client")>("../api/client");
  return {
    ...actual,
    bookingJobApi:{...actual.bookingJobApi,customerBookings:vi.fn()},
    documentApi:{...actual.documentApi,list:vi.fn()},
    productApi:{...actual.productApi,list:vi.fn()},
    repairApi:{...actual.repairApi,list:vi.fn(),get:vi.fn(),create:vi.fn()}
  };
});
const bookings=vi.mocked(bookingJobApi);
const documents=vi.mocked(documentApi);
const products=vi.mocked(productApi);
const repairs=vi.mocked(repairApi);

describe("customer repair and booking progress",()=>{
  beforeEach(()=>{
    vi.clearAllMocks();
    products.list.mockResolvedValue([]);
    repairs.list.mockResolvedValue([]);
    bookings.customerBookings.mockResolvedValue([]);
    documents.list.mockResolvedValue([]);
  });
  afterEach(()=>cleanup());

  it("loads authenticated customer bookings and displays current repair progress",async()=>{
    bookings.customerBookings.mockResolvedValue([{
      bookingId:"booking-12345678",repairRequestId:"repair-12345678",quotationId:"quote-1",
      providerId:"provider-1",technicianId:null,appointmentDate:"2026-12-20",timeSlot:"10:00-12:00",
      bookingStatus:"CONFIRMED",createdAt:"2026-12-10T10:00:00Z",updatedAt:"2026-12-11T12:00:00Z",
      repairJob:{repairJobId:"job-1",status:"IN_PROGRESS",createdAt:"2026-12-10T10:00:00Z",updatedAt:"2026-12-11T12:00:00Z"}
    }]);
    render(<RepairsPage/>);
    expect(await screen.findByText("Bookings and repair progress")).toBeInTheDocument();
    expect(await screen.findByText("CONFIRMED")).toBeInTheDocument();
    expect(screen.getByText("IN PROGRESS")).toBeInTheDocument();
    expect(screen.getByText("10:00-12:00")).toBeInTheDocument();
    expect(bookings.customerBookings).toHaveBeenCalledWith("customer-test-token");
  });

  it("reports booking API failures without fabricating progress",async()=>{
    bookings.customerBookings.mockRejectedValue(new Error("Booking Service unavailable"));
    render(<RepairsPage/>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Booking Service unavailable");
    expect(screen.queryByText("CONFIRMED")).not.toBeInTheDocument();
  });

  it("displays the persisted customer AI assessment in repair details",async()=>{
    const request={
      id:"repair-1",customerId:"customer-1",productId:"product-1",status:"READY_FOR_MATCHING",
      requestedAppointmentStart:null,requestedAppointmentEnd:null,attachmentDocumentIds:[],
      faultDetails:{id:"fault-1",faultDescription:"Washer will not drain"},
      aiAssessment:{
        assessmentId:"assessment-1",schemaVersion:"2",generatedAt:"2026-12-14T08:00:00Z",
        summary:{
          faultSummary:"The washer may have a restricted drain path.",
          possibleCauses:[{cause:"Blocked filter",reasoning:"Debris can restrict drainage.",confidence:0.8}],
          urgency:"MODERATE",troubleshootingGuidance:["Check the drain filter."],
          missingInformation:[],followUpQuestions:[],recommendedNextSteps:["Arrange an inspection."],
          safetyWarnings:["Disconnect power before inspection."],confidence:0.8,
          uncertaintyNotes:"An on-site inspection is required."
        }
      },
      createdAt:"2026-12-14T08:00:00Z",updatedAt:"2026-12-14T08:00:00Z"
    };
    repairs.list.mockResolvedValue([request]);
    repairs.get.mockResolvedValue(request);

    render(<RepairsPage/>);
    fireEvent.click(await screen.findByRole("button",{name:"View AI assessment"}));

    expect(await screen.findByRole("heading",{name:"Preliminary assessment"})).toBeInTheDocument();
    expect(screen.getByText("The washer may have a restricted drain path.")).toBeInTheDocument();
    expect(screen.getByText("Blocked filter")).toBeInTheDocument();
    expect(screen.getByText("Disconnect power before inspection.")).toBeInTheDocument();
    expect(screen.getByText(/AI-generated and advisory only/)).toBeInTheDocument();
    expect(repairs.get).toHaveBeenCalledWith("repair-1","customer-test-token");
  });

  it("explains that an assessment is pending instead of showing invented content",async()=>{
    repairs.list.mockResolvedValue([{
      id:"repair-pending",customerId:"customer-1",productId:"product-1",status:"PENDING",
      requestedAppointmentStart:null,requestedAppointmentEnd:null,attachmentDocumentIds:[],
      faultDetails:{id:"fault-pending",faultDescription:"Dishwasher is noisy"},
      aiAssessment:null,createdAt:"2026-12-14T08:00:00Z",updatedAt:"2026-12-14T08:00:00Z"
    }]);
    repairs.get.mockResolvedValue({
      id:"repair-pending",customerId:"customer-1",productId:"product-1",status:"PENDING",
      requestedAppointmentStart:null,requestedAppointmentEnd:null,attachmentDocumentIds:[],
      faultDetails:{id:"fault-pending",faultDescription:"Dishwasher is noisy"},
      aiAssessment:null,createdAt:"2026-12-14T08:00:00Z",updatedAt:"2026-12-14T08:00:00Z"
    });

    render(<RepairsPage/>);
    fireEvent.click(await screen.findByRole("button",{name:"View details"}));

    expect(await screen.findByRole("status")).toHaveTextContent("The AI assessment is still processing.");
    expect(screen.queryByText("Preliminary assessment")).not.toBeInTheDocument();
  });

  it("submits the selected future appointment window as ISO instants",async()=>{
    products.list.mockResolvedValue([{id:"product-1",name:"Laptop",serialNumber:"LAP-1"}]);
    repairs.create.mockResolvedValue({
      id:"repair-1",customerId:"customer-1",productId:"product-1",status:"SUBMITTED",
      requestedAppointmentStart:"2035-06-01T10:00:00Z",requestedAppointmentEnd:"2035-06-01T12:00:00Z",
      attachmentDocumentIds:[],faultDetails:{id:"fault-1",faultDescription:"Does not start"},
      createdAt:"2035-01-01T00:00:00Z",updatedAt:"2035-01-01T00:00:00Z"
    });
    render(<RepairsPage/>);
    fireEvent.change(await screen.findByLabelText("Fault description"),{target:{value:"Does not start"}});
    fireEvent.change(screen.getByLabelText("Requested appointment start"),{target:{value:"2035-06-01T10:00"}});
    fireEvent.change(screen.getByLabelText("Requested appointment end"),{target:{value:"2035-06-01T12:00"}});
    fireEvent.click(screen.getByRole("button",{name:"Submit repair request"}));
    await waitFor(()=>expect(repairs.create).toHaveBeenCalledWith(expect.objectContaining({
      productId:"product-1",requestedAppointmentStart:new Date("2035-06-01T10:00").toISOString(),
      requestedAppointmentEnd:new Date("2035-06-01T12:00").toISOString()
    }),"customer-test-token"));
  });

  it("rejects a requested appointment window that has already passed",async()=>{
    products.list.mockResolvedValue([{id:"product-1",name:"Laptop",serialNumber:"LAP-1"}]);
    render(<RepairsPage/>);
    fireEvent.change(await screen.findByLabelText("Fault description"),{target:{value:"Does not start"}});
    fireEvent.change(screen.getByLabelText("Requested appointment start"),{target:{value:"2020-01-01T10:00"}});
    fireEvent.change(screen.getByLabelText("Requested appointment end"),{target:{value:"2020-01-01T12:00"}});
    fireEvent.click(screen.getByRole("button",{name:"Submit repair request"}));
    expect(await screen.findByText("Choose a future appointment window with an end after its start.")).toBeInTheDocument();
    expect(repairs.create).not.toHaveBeenCalled();
  });
});
