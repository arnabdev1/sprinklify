// src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import App from "./App";
import Login from "./components/Login";
import { UserProvider } from "./UserContext";
import GlobalBackground from "./components/GlobalBackground";

import "./index.css";
import Signup from "./components/Signup";
import Home from "./components/Home";
import Optimizer from "./components/Optimizer";
import Layout from "./components/Layout";
import Dashboard from "./components/Dashboard";
import LawnAdvisor from "./components/LawnAdvisor";
import InsightsDashboard from "./components/InsightsDashboard";
import Drone from "./components/Drone";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <UserProvider>
      {/* Global Background Video */}
      <GlobalBackground />
      
      {/* Routing */}
      <Router>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup/>} />
          <Route path="/home" element={<Layout><Home/></Layout>} />
          <Route path="/optimizer" element={<Layout><Optimizer/></Layout>} />
          <Route path="/dashboard" element={<Layout><Dashboard/></Layout>} />
          <Route path="/insights" element={<Layout><InsightsDashboard/></Layout>} />
          <Route path="/advisor" element={<Layout><LawnAdvisor/></Layout>} />
            <Route path="/drone" element={<Layout><Drone/></Layout>} />
        </Routes>
      </Router>
    </UserProvider>
  </StrictMode>
);
