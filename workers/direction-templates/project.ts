import { makeProject } from "@revideo/core";
import brandCard from "./brand-card?scene";

export default makeProject({ scenes: [brandCard], settings: { rendering: { fps: 30 } } });
