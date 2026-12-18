import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {AdminProvidersPage,ComplaintsPage,ProviderJobsPage,ProviderQuotationsPage,ProviderRequestsPage} from "./ProviderPages";
vi.mock("../auth/AuthContext",()=>({useAuth:()=>({token:"test-token",profile:{email:"provider@example.com",role:"PROVIDER"},role:"PROVIDER"})}));
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const provider={id:"provider-1",businessName:"Repair Hub",ownerName:"Provider Owner",email:"provider@example.com",phone:"+919876543210",description:"",addressLine:"1 Main Road",city:"Hyderabad",state:"Telangana",postalCode:"500001",verificationStatus:"PENDING",active:true};
describe("R9 provider and admin workflows",()=>{
 it("loads only provider-matched repair request candidates from Matching Service",async()=>{
  vi.spyOn(globalThis,"fetch").mockResolvedValue(new Response(JSON.stringify([{repairRequestId:"request-1",assessmentId:"assessment-1",outcome:"MATCHED",rankingVersion:1,evaluatedAt:"2026-12-12T10:00:00Z",candidate:{providerId:"provider-1",providerName:"Repair Hub",technicianId:"tech-1",minimumSkillExpertise:3,totalYearsExperience:8,exactPostalCodeMatch:true,averageRating:4.8,reviewCount:12},requestDetails:{productId:"product-1",productCategoryId:"category-1",assessmentId:"assessment-1",faultCategory:"DRAIN_FAILURE",requiredSkills:["Plumbing"],serviceLocation:{city:"Hyderabad",state:"Telangana",postalCode:"500001",country:"IN"},faultDetails:{faultDescription:"Washer does not drain",errorCode:"E21",additionalInformation:"Humming noise"},attachmentDocumentIds:["document-1"]},product:{productName:"Washing machine",description:"Front load washer",categoryName:"Laundry",brandName:"FixBrand",modelName:"EcoWash",modelNumber:"EW-800",warrantyStartDate:"2026-01-01",warrantyEndDate:"2028-01-01",warrantyProvider:"Manufacturer",warrantyStatus:"ACTIVE"},attachmentPreviews:[{documentId:"document-1",documentType:"REPAIR_PHOTO",originalFileName:"repair.jpg",contentType:"image/jpeg",fileSize:1234,previewUrl:"https://storage.example.test/preview",expiresAt:"2026-12-12T10:05:00Z"}],assessment:{assessmentId:"assessment-1",repairRequestId:"request-1",schemaVersion:"2",generatedAt:"2026-12-12T10:00:00Z",assessment:{faultSummary:"Washer drain failure",possibleCauses:[{cause:"Blocked drain filter",reasoning:"Debris may block drainage",confidence:0.82}],urgency:"MODERATE",troubleshootingGuidance:["Inspect filter"],recommendedNextSteps:["Inspect filter"],safetyWarnings:["Disconnect power before inspection"],confidence:0.82,uncertaintyNotes:"On-site inspection required",faultCategory:"PLUMBING",requiredSkills:["Plumbing"]}}}]),{status:200,headers:{"Content-Type":"application/json"}}));
  render(<ProviderRequestsPage/>);
  await screen.findByText("Repair request request-1");
  expect(screen.getByText(/Technician candidate: tech-1/i)).toBeInTheDocument();
  expect(screen.getByText(/Exact postal-code match/i)).toBeInTheDocument();
  expect(screen.getByRole("link",{name:/View repair photo · repair.jpg/i})).toHaveAttribute("href","https://storage.example.test/preview");
  expect(screen.getByText(/AI assessment: Washer drain failure/i)).toBeInTheDocument();
 });
 it("loads provider-owned booking and repair job summaries",async()=>{
  vi.spyOn(globalThis,"fetch").mockResolvedValue(new Response(JSON.stringify([{bookingId:"booking-1",repairRequestId:"request-1",quotationId:"quote-1",customerId:"customer-1",technicianId:"tech-1",appointmentDate:"2026-12-20",timeSlot:"10:00-12:00",bookingStatus:"BOOKING_CONFIRMED",createdAt:"2026-12-12T10:00:00Z",updatedAt:"2026-12-12T10:00:00Z",repairJob:{repairJobId:"job-1",status:"INSPECTION_IN_PROGRESS",createdAt:"2026-12-12T10:00:00Z",updatedAt:"2026-12-12T10:00:00Z"}}]),{status:200,headers:{"Content-Type":"application/json"}}));
  render(<ProviderJobsPage/>);
  await screen.findByText("Booking booking-1");
  expect(screen.getByText(/INSPECTION_IN_PROGRESS · job-1/i)).toBeInTheDocument();
 });
 it("lists and resolves complaints and disputes",async()=>{
  const fetchMock=vi.spyOn(globalThis,"fetch").mockImplementation(async(input,init)=>{
   const url=String(input);
   if(url.endsWith("/api/v1/complaints/complaint-1")&&init?.method==="PUT"){
    return new Response(JSON.stringify({id:"complaint-1",customerId:"customer@example.com",subject:"Service dispute",description:"Technician arrived late",status:"RESOLVED",resolution:"Refund approved",createdAt:"2026-12-12T00:00:00Z",updatedAt:"2026-12-12T00:00:00Z"}),{status:200,headers:{"Content-Type":"application/json"}});
   }
   if(url.endsWith("/api/v1/complaints")){
    return new Response(JSON.stringify([{id:"complaint-1",customerId:"customer@example.com",subject:"Service dispute",description:"Technician arrived late",status:"OPEN",createdAt:"2026-12-12T00:00:00Z",updatedAt:"2026-12-12T00:00:00Z"}]),{status:200,headers:{"Content-Type":"application/json"}});
   }
   return new Response("{}",{status:200,headers:{"Content-Type":"application/json"}});
  });
  render(<MemoryRouter><ComplaintsPage/></MemoryRouter>);
  await screen.findByText("Service dispute");
  fireEvent.click(screen.getByRole("button",{name:"Review"}));
  fireEvent.change(screen.getByLabelText("Resolution"),{target:{value:"Refund approved"}});
  fireEvent.change(screen.getByLabelText("Status"),{target:{value:"RESOLVED"}});
  fireEvent.click(screen.getByRole("button",{name:"Update complaint"}));
  await screen.findByText("Complaint updated.");
  expect(fetchMock.mock.calls.some(([url,init])=>String(url).endsWith("/api/v1/complaints/complaint-1")&&init?.method==="PUT")).toBe(true);
 });
 it("submits itemised provider quotations without trusting client-supplied identities",async()=>{
  const fetchMock=vi.spyOn(globalThis,"fetch").mockResolvedValue(new Response(JSON.stringify({id:"quote-1",status:"SUBMITTED"}),{status:201,headers:{"Content-Type":"application/json"}}));
  render(<ProviderQuotationsPage/>);
  fireEvent.change(screen.getByLabelText("Repair request ID"),{target:{value:"request-1"}});
  fireEvent.change(screen.getByLabelText("Parts description"),{target:{value:"Pump"}});
  fireEvent.click(screen.getByRole("button",{name:"Submit quotation"}));
  await screen.findByText(/Quotation submitted and confirmed/i);
  const [,init]=fetchMock.mock.calls[0];const body=JSON.parse(String(init?.body));
  expect(body.repairRequestId).toBe("request-1");expect(body.items).toHaveLength(2);expect(body.providerId).toBeUndefined();expect(body.customerId).toBeUndefined();
 });
 it("loads provider profiles and calls the admin verification endpoint",async()=>{
  const fetchMock=vi.spyOn(globalThis,"fetch").mockImplementation(async(input)=>{
   const url=String(input);
   if(url.endsWith("/api/providers"))return new Response(JSON.stringify([provider]),{status:200,headers:{"Content-Type":"application/json"}});
   if(url.endsWith("/api/providers/provider-1/verification"))return new Response(JSON.stringify({providerId:"provider-1",verificationStatus:"VERIFIED"}),{status:200,headers:{"Content-Type":"application/json"}});
   return new Response("{}",{status:200,headers:{"Content-Type":"application/json"}});
  });
  render(<AdminProvidersPage/>);
  await screen.findByText("Repair Hub");
  fireEvent.click(screen.getByRole("button",{name:"Verify"}));
  await screen.findByText("Provider verification updated.");
  await waitFor(()=>expect(fetchMock.mock.calls.some(([url,init])=>String(url).endsWith("/api/providers/provider-1/verification")&&init?.method==="PUT")).toBe(true));
 });
});
