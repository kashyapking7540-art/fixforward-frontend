export class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); this.name = "ApiError"; }
}
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8086").replace(/\/$/, "");
export async function apiRequest<T>(path: string, options: RequestInit = {}, accessToken?: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (typeof options.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", "Bearer " + accessToken);
  let response: Response;
  try { response = await fetch(apiBaseUrl + (path.startsWith("/") ? path : "/" + path), { ...options, headers }); }
  catch { throw new ApiError(0, "Unable to reach FixForward. Check your connection and try again."); }
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as {message?:string;detail?:string}|null;
    throw new ApiError(response.status, payload?.message ?? payload?.detail ?? ("Request failed (" + response.status + ")."));
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export interface IdentityTokenResponse { accessToken:string; tokenType:string; expiresIn:number; email:string; role:string; }
export interface CustomerProfile { email:string; role:string; }
export const identityApi = {
  register: (input:{fullName:string;email:string;password:string;phoneNumber?:string}) => apiRequest<{message:string;email:string;role:string}>("/api/v1/identity/register",{method:"POST",body:JSON.stringify(input)}),
  registerProvider: (input:{fullName:string;email:string;password:string;phoneNumber?:string}) => apiRequest<{message:string;email:string;role:string}>("/api/v1/identity/register/provider",{method:"POST",body:JSON.stringify(input)}),
  login: (input:{email:string;password:string}) => apiRequest<IdentityTokenResponse>("/api/v1/identity/login",{method:"POST",body:JSON.stringify(input)}),
  profile: (token:string) => apiRequest<CustomerProfile>("/api/v1/identity/customer/me",{},token)
};

export interface ProductRecord {
  id: string;
  name: string;
  description?: string | null;
  serialNumber: string;
  categoryId?: string | null;
  modelId?: string | null;
  warrantyStartDate?: string | null;
  warrantyEndDate?: string | null;
  warrantyProvider?: string | null;
  warrantyStatus?: string | null;
  createdAt?: string;
  updatedAt?: string;
}
export interface ProductHistoryReference {
  id: string;
  productId: string;
  historyType: string;
  referenceId: string;
  sourceService: string;
  description?: string | null;
  recordedAt: string;
}
export interface ProductPassport {
  product: ProductRecord;
  historyReferences: ProductHistoryReference[];
}
export interface ProductInput {
  name: string;
  description?: string;
  serialNumber: string;
  warrantyStartDate?: string;
  warrantyEndDate?: string;
  warrantyProvider?: string;
  warrantyStatus?: string;
}
export const productApi = {
  list: (token: string) => apiRequest<ProductRecord[]>("/api/products", {}, token),
  register: (input: ProductInput, token: string) => apiRequest<ProductRecord>("/api/products", {
    method: "POST", body: JSON.stringify(input)
  }, token),
  passport: (productId: string, token: string) => apiRequest<ProductPassport>(
    "/api/products/" + encodeURIComponent(productId) + "/passport", {}, token
  )
};

export interface RepairRequestRecord {
  id:string;
  customerId:string;
  productId:string;
  status:string;
  requestedAppointmentStart:string|null;
  requestedAppointmentEnd:string|null;
  attachmentDocumentIds:string[];
  faultDetails:{id:string;faultDescription:string;errorCode?:string|null;additionalInformation?:string|null};
  aiAssessment?:RepairAssessmentRecord|null;
  createdAt:string;
  updatedAt:string;
}
export interface RepairAssessmentPossibleCause {
  cause:string;
  reasoning:string;
  confidence:number;
}
export interface RepairAssessmentSummary {
  faultSummary:string;
  possibleCauses:RepairAssessmentPossibleCause[];
  urgency:string;
  troubleshootingGuidance:string[];
  missingInformation:string[];
  followUpQuestions:string[];
  recommendedNextSteps:string[];
  safetyWarnings:string[];
  confidence:number;
  uncertaintyNotes:string;
}
export interface RepairAssessmentRecord {
  assessmentId:string;
  schemaVersion:string;
  generatedAt:string;
  summary:Partial<RepairAssessmentSummary>;
}
export interface CreateRepairRequestInput {
  productId:string;
  requestedAppointmentStart:string;
  requestedAppointmentEnd:string;
  faultDetails:{faultDescription:string;errorCode?:string|null;additionalInformation?:string|null};
  attachmentDocumentIds?:string[];
}
export const repairApi = {
  list: (token:string) => apiRequest<RepairRequestRecord[]>("/api/v1/repair-requests",{},token),
  get: (id:string,token:string) => apiRequest<RepairRequestRecord>("/api/v1/repair-requests/"+encodeURIComponent(id),{},token),
  create: (input:CreateRepairRequestInput,token:string) => apiRequest<RepairRequestRecord>(
    "/api/v1/repair-requests",{method:"POST",body:JSON.stringify(input)},token
  )
};

export type DocumentType = "INVOICE"|"WARRANTY"|"USER_MANUAL"|"SERVICE_RECORD"|"REPAIR_PHOTO"|"REPAIR_VIDEO"|"OTHER";
export interface DocumentRecord {
  id:string;
  ownerId:string;
  productId?:string|null;
  documentType:DocumentType;
  originalFileName:string;
  contentType:string;
  fileSize:number;
  uploadStatus:"PENDING"|"COMPLETED"|"FAILED";
  ocrStatus:"NOT_STARTED"|"PROCESSING"|"COMPLETED"|"FAILED"|"NOT_APPLICABLE";
  extractionStatus:"NOT_STARTED"|"PROCESSING"|"COMPLETED"|"FAILED"|"AWAITING_CONFIRMATION"|"CONFIRMED";
  createdAt:string;
}
export interface StructuredExtractionField {
  value:string|number|null;
  confidence:number|null;
  evidence:string|null;
}
export interface DocumentStructuredExtraction {
  documentId:string;
  documentType:DocumentType;
  extractionStatus:string;
  schemaVersion:string;
  fields:Record<string,StructuredExtractionField|null>;
}
export interface DocumentConfirmation {
  documentId:string;
  documentType:DocumentType;
  extractionStatus:string;
  confirmedAt:string;
  fields:Record<string,string|number|null>;
}
export const documentApi = {
  list:(token:string)=>apiRequest<DocumentRecord[]>("/api/v1/documents",{},token),
  upload:(file:File,documentType:DocumentType,token:string,productId?:string)=>{
    const body=new FormData();
    body.append("file",file);
    body.append("documentType",documentType);
    if(productId)body.append("productId",productId);
    return apiRequest<DocumentRecord>("/api/v1/documents",{method:"POST",body},token);
  },
  extractInvoiceText:(id:string,token:string)=>apiRequest<{documentId:string;extractedText:string}>(
    "/api/v1/documents/"+encodeURIComponent(id)+"/extract-text",{method:"POST"},token),
  extractWarrantyText:(id:string,token:string)=>apiRequest<{documentId:string;warrantyText:string}>(
    "/api/v1/documents/"+encodeURIComponent(id)+"/extract-warranty-text",{method:"POST"},token),
  extractStructured:(id:string,token:string)=>apiRequest<DocumentStructuredExtraction>(
    "/api/v1/documents/"+encodeURIComponent(id)+"/extract-structured",{method:"POST"},token),
  confirm:(id:string,fields:Record<string,string|number|null>,token:string)=>apiRequest<DocumentConfirmation>(
    "/api/v1/documents/"+encodeURIComponent(id)+"/confirm-extraction",
    {method:"POST",body:JSON.stringify({fields})},token),
  download:async(id:string,token:string)=>{
    const response=await fetch(apiBaseUrl+"/api/v1/documents/"+encodeURIComponent(id)+"/download",{
      headers:{Authorization:"Bearer "+token}
    });
    if(!response.ok){
      const payload=await response.json().catch(()=>null) as {message?:string;detail?:string}|null;
      throw new ApiError(response.status,payload?.message??payload?.detail??("Download failed ("+response.status+")"));
    }
    const disposition=response.headers.get("Content-Disposition");
    const filenameMatch=disposition?.match(/filename="?([^";]+)"?/i);
    return {blob:await response.blob(),filename:filenameMatch?.[1]??"fixforward-document"};
  }
};

export interface QuotationItemRecord {
  id:string;
  kind:string;
  description:string;
  quantity:number;
  unitPrice:number;
  lineTotal:number;
}
export interface QuotationRecord {
  id:string;
  repairRequestId:string;
  providerId:string;
  customerId:string;
  status:"DRAFT"|"SUBMITTED"|"ACCEPTED"|"REJECTED"|"CANCELLED"|string;
  currency:string;
  subtotal:number;
  tax:number;
  total:number;
  aiAnalysis?:string|null;
  createdAt:string;
  items:QuotationItemRecord[];
}
export const quotationApi = {
  listForRepairRequest:(repairRequestId:string,token:string)=>apiRequest<QuotationRecord[]>(
    "/api/v1/quotations?repairRequestId="+encodeURIComponent(repairRequestId),{},token),
  analyze:(quotationId:string,token:string)=>apiRequest<QuotationRecord>(
    "/api/v1/quotations/"+encodeURIComponent(quotationId)+"/analysis",{method:"POST"},token),
  accept:(quotationId:string,token:string)=>apiRequest<QuotationRecord>(
    "/api/v1/quotations/"+encodeURIComponent(quotationId)+"/accept",{method:"POST"},token)
};

export interface LifecycleOptionRecord {
  id:string;
  type:string;
  feasible:boolean;
  calculationStatus:string;
  rank:number|null;
  score:number|null;
  estimatedValue:number|null;
  explanation:string;
}
export interface LifecycleAssessmentRecord {
  id:string;
  productId:string;
  conditionScore:number;
  ageYears:number;
  createdAt:string;
  currency:string|null;
  options:LifecycleOptionRecord[];
}
export interface LifecycleMoneyEvidenceInput {
  amount:number;
  currency:string;
  source:string;
  sourceReference?:string;
  observedAt:string;
}
export interface CreateLifecycleAssessmentInput {
  productId:string;
  repairRequestId?:string;
  conditionScore:number;
  ageYears:number;
  inputs?:{
    repairEstimate?:LifecycleMoneyEvidenceInput;
    replacementPrice?:LifecycleMoneyEvidenceInput;
  };
}
export interface LifecycleExplanationRecord {
  summary:string;
  optionExplanations:{type:string;explanation:string}[];
  limitations:string[];
  disclaimer:string;
}
export const lifecycleApi = {
  create:(input:CreateLifecycleAssessmentInput,token:string)=>apiRequest<LifecycleAssessmentRecord>(
    "/api/v1/lifecycle-assessments",{method:"POST",body:JSON.stringify(input)},token),
  get:(id:string,token:string)=>apiRequest<LifecycleAssessmentRecord>(
    "/api/v1/lifecycle-assessments/"+encodeURIComponent(id),{},token),
  explain:(id:string,token:string)=>apiRequest<LifecycleExplanationRecord>(
    "/api/v1/lifecycle-assessments/"+encodeURIComponent(id)+"/explanation",{},token)
};


export interface ProviderProfileRecord {
  id:string; businessName:string; ownerName:string; email:string; phone:string;
  description?:string|null; addressLine:string; city:string; state:string; postalCode:string;
  verificationStatus:"PENDING"|"VERIFIED"|"REJECTED"; active:boolean;
}
export interface ProviderRegistrationInput {
  businessName:string; ownerName:string; email:string; phone:string; description?:string;
  addressLine:string; city:string; state:string; postalCode:string;
}
export interface TechnicianRecord {
  id:string; providerId:string; firstName:string; lastName:string; email?:string|null;
  phone:string; active:boolean;
}
export interface TechnicianSkillRecord {
  id:string; technicianId:string; skillName:string; expertiseLevel:"BEGINNER"|"INTERMEDIATE"|"ADVANCED"|"EXPERT";
  yearsExperience:number|null;
}
export interface ProviderServiceAreaRecord {id:string;city:string;state:string;postalCode?:string|null;active:boolean;}
export interface ComplaintRecord {
  id:string; customerId:string; subject:string; description:string;
  relatedBookingId?:string|null; status:"OPEN"|"IN_REVIEW"|"RESOLVED"|"REJECTED";
  resolution?:string|null; createdAt:string; updatedAt:string;
}
export interface WeeklyAvailabilityRecord {intervals:{dayOfWeek:number;startTime:string;endTime:string}[];}
export const complaintApi = {
  create:(input:{subject:string;description:string;relatedBookingId?:string},token:string)=>
    apiRequest<ComplaintRecord>("/api/v1/complaints",{method:"POST",body:JSON.stringify(input)},token),
  list:(token:string)=>apiRequest<ComplaintRecord[]>("/api/v1/complaints",{},token),
  get:(id:string,token:string)=>apiRequest<ComplaintRecord>("/api/v1/complaints/"+encodeURIComponent(id),{},token),
  update:(id:string,input:{status:ComplaintRecord["status"];resolution?:string},token:string)=>
    apiRequest<ComplaintRecord>("/api/v1/complaints/"+encodeURIComponent(id),{method:"PUT",body:JSON.stringify(input)},token)
};
export const providerApi = {
  me:(token:string)=>apiRequest<{providerId:string}>("/api/providers/me",{},token),
  get:(id:string,token:string)=>apiRequest<ProviderProfileRecord>("/api/providers/"+encodeURIComponent(id),{},token),
  list:(token:string)=>apiRequest<ProviderProfileRecord[]>("/api/providers",{},token),
  register:(input:ProviderRegistrationInput,token:string)=>apiRequest<ProviderProfileRecord>("/api/providers",{method:"POST",body:JSON.stringify(input)},token),
  technicians:(providerId:string,token:string)=>apiRequest<TechnicianRecord[]>("/api/providers/"+encodeURIComponent(providerId)+"/technicians",{},token),
  createTechnician:(providerId:string,input:{firstName:string;lastName:string;email?:string;phone:string},token:string)=>apiRequest<TechnicianRecord>("/api/providers/"+encodeURIComponent(providerId)+"/technicians",{method:"POST",body:JSON.stringify(input)},token),
  skills:(providerId:string,technicianId:string,token:string)=>apiRequest<TechnicianSkillRecord[]>("/api/providers/"+encodeURIComponent(providerId)+"/technicians/"+encodeURIComponent(technicianId)+"/skills",{},token),
  addSkill:(providerId:string,technicianId:string,input:{skillName:string;expertiseLevel:TechnicianSkillRecord["expertiseLevel"];yearsExperience:number},token:string)=>apiRequest<TechnicianSkillRecord>("/api/providers/"+encodeURIComponent(providerId)+"/technicians/"+encodeURIComponent(technicianId)+"/skills",{method:"POST",body:JSON.stringify(input)},token),
  weeklyAvailability:(providerId:string,technicianId:string,token:string)=>apiRequest<WeeklyAvailabilityRecord>("/api/providers/"+encodeURIComponent(providerId)+"/technicians/"+encodeURIComponent(technicianId)+"/availability/weekly",{},token),
  saveWeeklyAvailability:(providerId:string,technicianId:string,input:WeeklyAvailabilityRecord,token:string)=>apiRequest<WeeklyAvailabilityRecord>("/api/providers/"+encodeURIComponent(providerId)+"/technicians/"+encodeURIComponent(technicianId)+"/availability/weekly",{method:"PUT",body:JSON.stringify(input)},token),
  serviceAreas:(providerId:string,token:string)=>apiRequest<ProviderServiceAreaRecord[]>("/api/providers/"+encodeURIComponent(providerId)+"/service-areas",{},token),
  addServiceArea:(providerId:string,input:{city:string;state:string;postalCode?:string;active:boolean},token:string)=>apiRequest<ProviderServiceAreaRecord>("/api/providers/"+encodeURIComponent(providerId)+"/service-areas",{method:"POST",body:JSON.stringify(input)},token),
  verification:(providerId:string,token:string)=>apiRequest<{providerId:string;verificationStatus:string}>("/api/providers/"+encodeURIComponent(providerId)+"/verification",{},token),
  updateVerification:(providerId:string,verificationStatus:"PENDING"|"VERIFIED"|"REJECTED",token:string)=>apiRequest<{providerId:string;verificationStatus:string}>("/api/providers/"+encodeURIComponent(providerId)+"/verification",{method:"PUT",body:JSON.stringify({verificationStatus})},token)
};
export const providerQuotationApi = {
  create:(input:{repairRequestId:string;currency:string;items:{kind:string;description:string;quantity:number;unitPrice:number}[]},token:string)=>
    apiRequest<Record<string,unknown>>("/api/v1/quotations",{method:"POST",body:JSON.stringify(input)},token)
};
export const bookingJobApi = {
  customerBookings:(token:string)=>apiRequest<CustomerBookingSummary[]>("/api/v1/bookings/customer",{},token),
  providerBookings:(token:string)=>apiRequest<ProviderBookingSummary[]>("/api/v1/bookings/provider",{},token),
  schedule:(bookingId:string,input:{appointmentDate:string;timeSlot:string},token:string)=>
    apiRequest<Record<string,unknown>>("/api/v1/bookings/"+encodeURIComponent(bookingId)+"/appointment",{method:"PUT",body:JSON.stringify(input)},token),
  assignTechnician:(bookingId:string,technicianId:string,token:string)=>
    apiRequest<Record<string,unknown>>("/api/v1/bookings/"+encodeURIComponent(bookingId)+"/technician",{method:"PUT",body:JSON.stringify({technicianId})},token),
  inspections:(jobId:string,token:string)=>apiRequest<Record<string,unknown>[]>("/api/v1/repair-jobs/"+encodeURIComponent(jobId)+"/inspections",{},token),
  createInspection:(jobId:string,input:{actualSymptoms:string;inspectionObservations:string;suspectedFault:string;diagnosticResults:string;requiredParts:string[];recommendedRepair:string},token:string)=>
    apiRequest<Record<string,unknown>>("/api/v1/repair-jobs/"+encodeURIComponent(jobId)+"/inspections",{method:"POST",body:JSON.stringify(input)},token)
};

export interface ProviderMatchingInboxEntry {
  repairRequestId:string;assessmentId:string;outcome:string;rankingVersion:number;evaluatedAt:string;
  candidate:{providerId:string;providerName:string;technicianId:string;minimumSkillExpertise:number;totalYearsExperience:number;exactPostalCodeMatch:boolean;averageRating:number|null;reviewCount:number|null};
  requestDetails:{productId:string;productCategoryId:string;assessmentId:string;faultCategory:string;requiredSkills:string[];serviceLocation:{city:string;state:string;postalCode:string|null;country:string};faultDetails:{faultDescription:string;errorCode:string|null;additionalInformation:string|null}|null;attachmentDocumentIds:string[]};
  product:{productName:string;description:string|null;categoryName:string|null;brandName:string|null;modelName:string|null;modelNumber:string|null;warrantyStartDate:string|null;warrantyEndDate:string|null;warrantyProvider:string|null;warrantyStatus:string|null};
  attachmentPreviews:{documentId:string;documentType:string;originalFileName:string;contentType:string;fileSize:number;previewUrl:string;expiresAt:string}[];
  assessment:{assessmentId:string;repairRequestId:string;schemaVersion:string;generatedAt:string;assessment:{faultSummary:string;possibleCauses:{cause:string;reasoning:string;confidence:number}[];urgency:string;troubleshootingGuidance:string[];recommendedNextSteps:string[];safetyWarnings:string[];confidence:number;uncertaintyNotes:string;faultCategory:string;requiredSkills:string[]}};
}
export interface CustomerBookingSummary {
  bookingId:string;repairRequestId:string;quotationId:string;providerId:string;technicianId:string|null;
  appointmentDate:string|null;timeSlot:string|null;bookingStatus:string;createdAt:string;updatedAt:string;
  repairJob:{repairJobId:string;status:string;createdAt:string;updatedAt:string}|null;
}
export interface ProviderBookingSummary {
  bookingId:string;repairRequestId:string;quotationId:string;customerId:string;technicianId:string|null;
  appointmentDate:string|null;timeSlot:string|null;bookingStatus:string;createdAt:string;updatedAt:string;
  repairJob:{repairJobId:string;status:string;createdAt:string;updatedAt:string}|null;
}
export const providerMatchingInboxApi = {
  list:(token:string)=>apiRequest<ProviderMatchingInboxEntry[]>("/api/v1/provider/matching/repair-requests",{},token)
};


export interface ConversationCreatedRecord { conversationId:string; }
export interface ConversationAnswerRecord { conversationId:string; answer:string; }
export const conversationApi = {
  create:(token:string)=>apiRequest<ConversationCreatedRecord>(
    "/api/v1/conversations",{method:"POST"},token
  ),
  ask:(conversationId:string,question:string,token:string)=>apiRequest<ConversationAnswerRecord>(
    "/api/v1/conversations/"+encodeURIComponent(conversationId)+"/ask",
    {method:"POST",body:JSON.stringify({question})},token
  )
};

export interface ProductPassportAssistantResponse { productId:string; answer:string; productDataRetrieved:boolean; grounded:boolean; disclaimer:string; }
export const productPassportAssistantApi = {
  ask:(productId:string,question:string,token:string)=>apiRequest<ProductPassportAssistantResponse>(
    "/api/v1/product-passport/"+encodeURIComponent(productId)+"/ask",
    {method:"POST",body:JSON.stringify({question})},token
  )
};
export interface MaintenanceRecordSummary { historyType:string; description:string; recordedAt:string; }
export interface MaintenanceRecommendationResponse { productId:string; answer:string; recordsUsed:MaintenanceRecordSummary[]; grounded:boolean; disclaimer:string; }
export const maintenanceRecommendationApi = {
  ask:(productId:string,question:string,token:string)=>apiRequest<MaintenanceRecommendationResponse>(
    "/api/v1/maintenance-recommendations/"+encodeURIComponent(productId)+"/ask",
    {method:"POST",body:JSON.stringify({question})},token
  )
};
