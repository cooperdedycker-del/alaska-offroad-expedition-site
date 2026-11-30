import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import AlaskaOffroadExpedition from "./AlaskaOffroadExpedition.jsx";
import ReservationConfirmed from "./pages/ReservationConfirmed.jsx";
import BookPackage from "./BookPackage.jsx";
import PlanYourTrip from "./pages/PlanYourTrip.jsx";
import ElopementPackages from "./components/ElopementPackages.jsx";

import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AlaskaOffroadExpedition />} />
        <Route path="/shop" element={<AlaskaOffroadExpedition shopOnly />} />
        <Route path="/plan-your-trip" element={<PlanYourTrip />} />
        <Route path="/book-package" element={<BookPackage />} />
        <Route path="/reservation-confirmed" element={<ReservationConfirmed />} />
        <Route path="/elopements" element={<ElopementPackages />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
