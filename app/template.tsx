"use client";

import { motion } from "framer-motion";

// template.tsx re-mounts on every navigation, which gives each page an enter transition.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
      transition={{ type: "spring", stiffness: 140, damping: 22, mass: 0.8 }}
    >
      {children}
    </motion.div>
  );
}
