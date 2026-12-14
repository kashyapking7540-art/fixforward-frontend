import {fireEvent,render,screen,within} from "@testing-library/react";
import {describe,it,expect,vi} from "vitest";
import {MemoryRouter} from "react-router-dom";
import {AuthProvider} from "../auth/AuthContext";
import {ProviderAccountRegistrationPage} from "./ProviderAccountRegistrationPage";

describe("provider account registration",()=>{
 it("creates a provider account and directs the user to sign in",async()=>{
  const fetchMock=vi.spyOn(globalThis,"fetch").mockResolvedValue(new Response(JSON.stringify({
   message:"Provider account created successfully.",
   email:"provider@example.com",
   role:"PROVIDER"
  }),{status:201,headers:{"Content-Type":"application/json"}}));
  render(<MemoryRouter><AuthProvider><ProviderAccountRegistrationPage/></AuthProvider></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Full name"),{target:{value:"Provider Owner"}});
  fireEvent.change(screen.getByLabelText("Email address"),{target:{value:"provider@example.com"}});
  fireEvent.change(screen.getByLabelText("Password"),{target:{value:"ProviderTest123"}});
  fireEvent.click(screen.getByRole("button",{name:"Create provider account"}));
  expect(await screen.findByRole("status")).toHaveTextContent("Provider account created successfully.");
  expect(screen.getByText("After signing in, submit your business profile. It will be pending until an administrator reviews it.")).toBeInTheDocument();
  expect(within(screen.getByRole("status")).getByRole("link",{name:"Sign in"})).toHaveAttribute("href","/login");
  expect(fetchMock).toHaveBeenCalledWith("http://localhost:8086/api/v1/identity/register/provider",expect.objectContaining({method:"POST"}));
  fetchMock.mockRestore();
 });
});
