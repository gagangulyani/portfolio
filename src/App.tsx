import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "./site/Layout";
import { Community, Home, Missing, Notes, Photos, Projects, Studio, Work } from "./site/pages";
import useAnalytics from "./hooks/useAnalytics";
import "./site/site.css";

const App = () => {
  useAnalytics(); // Track page views and analytics
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/work" element={<Work />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/studio" element={<Studio />} />
          <Route path="/photos" element={<Photos />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="/community" element={<Community />} />
          <Route path="*" element={<Missing />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
