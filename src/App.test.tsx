import {cleanup,render,screen} from "@testing-library/react";
import {afterEach,describe,it,expect} from "vitest";
import {MemoryRouter} from "react-router-dom";
import {AuthProvider} from "./auth/AuthContext";
import App from "./App";
afterEach(cleanup);
describe("customer portal routes",()=>{it("redirects unauthenticated visitors to sign in",async()=>{render(<MemoryRouter initialEntries={["/"]}><AuthProvider><App/></AuthProvider></MemoryRouter>);expect(await screen.findByRole("heading",{name:"Sign in to FixForward"})).toBeInTheDocument();});it("renders the registration page with a provider signup link",()=>{render(<MemoryRouter initialEntries={["/register"]}><AuthProvider><App/></AuthProvider></MemoryRouter>);expect(screen.getByRole("heading",{name:"Create your account"})).toBeInTheDocument();expect(screen.getByRole("link",{name:"Create a provider account"})).toHaveAttribute("href","/register/provider");});it("renders provider account signup as a public route",()=>{render(<MemoryRouter initialEntries={["/register/provider"]}><AuthProvider><App/></AuthProvider></MemoryRouter>);expect(screen.getByRole("heading",{name:"Create a provider account"})).toBeInTheDocument();});});
