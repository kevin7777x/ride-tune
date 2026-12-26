import React from "react";
const P = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, "aria-hidden": true };
export const WallIcon = () => (<svg {...P}><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg>);
export const GarageIcon = () => (<svg {...P}><path d="M3 10l9-6 9 6v10H3z" /><path d="M8 20v-6h8v6" /></svg>);
export const PersonIcon = () => (<svg {...P}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>);
