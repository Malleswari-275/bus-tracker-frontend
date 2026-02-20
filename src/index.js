import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import Viewer from "./Viewer";

const isMobile =
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(isMobile ? <App /> : <Viewer />);
