import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import AlaskaOffroadExpedition from "./AlaskaOffroadExpedition.jsx";
import ReservationConfirmed from "./pages/ReservationConfirmed.jsx";
import BookPackage from "./BookPackage.jsx";
import PlanYourTrip from "./pages/PlanYourTrip.jsx";
import MultiDayExpeditions from "./pages/MultiDayExpeditions.jsx";

import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AlaskaOffroadExpedition />} />
        <Route path="/shop" element={<AlaskaOffroadExpedition shopOnly />} />
        <Route path="/plan-your-trip" element={<PlanYourTrip />} />
        <Route path="/multi-day-expeditions" element={<MultiDayExpeditions />} />
        <Route path="/book-package" element={<BookPackage />} />
        <Route path="/reservation-confirmed" element={<ReservationConfirmed />} />
        {/* Keep old shared links working, but show photography inline on the homepage. */}
        <Route path="/elopements" element={<Navigate to="/#excursions" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
