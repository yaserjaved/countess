"use client";

import { motion } from "motion/react";

/** Each tab fades in when you switch to it. Opacity only: a transform here would break the
 *  fixed top bar and actions inside the screen. The content's own rise comes from `stagger`. */
export default function TabTemplate({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.22, ease: "easeOut" }}>
      {children}
    </motion.div>
  );
}
