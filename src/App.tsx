import {Navigate,Route,Routes} from "react-router-dom";
import {ProtectedRoute} from "./auth/ProtectedRoute";
import {useAuth} from "./auth/AuthContext";
import {AppShell} from "./components/AppShell";
import {DashboardPage} from "./pages/DashboardPage";
import {LoginPage} from "./pages/LoginPage";
import {RegisterPage} from "./pages/RegisterPage";
import {ProviderAccountRegistrationPage} from "./pages/ProviderAccountRegistrationPage";
import {ProductsPage} from "./pages/ProductsPage";
import {RepairsPage} from "./pages/RepairsPage";
import {DocumentsPage} from "./pages/DocumentsPage";
import {QuotationsPage} from "./pages/QuotationsPage";
import {LifecyclePage} from "./pages/LifecyclePage";
import {AssistantPage} from "./pages/AssistantPage";
import {AdminDashboardPage,AdminProvidersPage,ComplaintsPage,ProviderDashboardPage,ProviderRegistrationPage,ProviderTechniciansPage,ProviderRequestsPage,ProviderQuotationsPage,ProviderJobsPage,ProviderInspectionsPage} from "./pages/ProviderPages";
function RoleHome(){const {role}=useAuth();return <Navigate to={role==="PROVIDER"?"/provider":role==="ADMIN"?"/admin":"/"} replace/>;}
export default function App(){return <Routes>
 <Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<RegisterPage/>}/><Route path="/register/provider" element={<ProviderAccountRegistrationPage/>}/>
 <Route element={<ProtectedRoute roles={["CUSTOMER"]}/>}><Route element={<AppShell/>}>
  <Route path="/" element={<DashboardPage/>}/>
  <Route path="/products" element={<ProductsPage/>}/><Route path="/documents" element={<DocumentsPage/>}/>
  <Route path="/repairs" element={<RepairsPage/>}/><Route path="/quotations" element={<QuotationsPage/>}/>
  <Route path="/lifecycle" element={<LifecyclePage/>}/><Route path="/assistant" element={<AssistantPage/>}/>
 </Route></Route>
 <Route element={<ProtectedRoute roles={["PROVIDER"]}/>}><Route element={<AppShell/>}>
  <Route path="/provider" element={<ProviderDashboardPage/>}/><Route path="/provider/register" element={<ProviderRegistrationPage/>}/>
  <Route path="/provider/technicians" element={<ProviderTechniciansPage/>}/><Route path="/provider/requests" element={<ProviderRequestsPage/>}/>
  <Route path="/provider/quotations" element={<ProviderQuotationsPage/>}/><Route path="/provider/jobs" element={<ProviderJobsPage/>}/>
  <Route path="/provider/inspections" element={<ProviderInspectionsPage/>}/>
 </Route></Route>
 <Route element={<ProtectedRoute roles={["ADMIN"]}/>}><Route element={<AppShell/>}>
  <Route path="/admin" element={<AdminDashboardPage/>}/><Route path="/admin/providers" element={<AdminProvidersPage/>}/>
  <Route path="/admin/complaints" element={<ComplaintsPage/>}/>
 </Route></Route>
 <Route path="*" element={<RoleHome/>}/>
</Routes>;}
