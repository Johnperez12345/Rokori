import { Ionicons } from "@expo/vector-icons";
import React from "react";

export const Verified = ({ on, size = 16 }: { on?: boolean; size?: number }) =>
  on ? <Ionicons name="checkmark-circle" size={size} color="#335FFF" accessibilityLabel="Verified" /> : null;
