import { Navigate } from "react-router-dom";

// SchoolOS currently offers one public subscription. Keep legacy plan URLs
// pointed at the single registration flow instead of showing stale plan cards.
export default function SchoolPlanSelection() {
  return <Navigate to="/register-school" replace />;
}
