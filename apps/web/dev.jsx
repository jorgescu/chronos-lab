// Only scripts/dev.mjs bundles this entry. Keep main.jsx free of QA imports.
import "./main.jsx";
import "./dev.css";
import React from "react";
import { createRoot } from "react-dom/client";
import Scootch from "scootch";

const tools = document.body.appendChild(document.createElement("div"));
createRoot(tools).render(<Scootch layout="panel" />);
