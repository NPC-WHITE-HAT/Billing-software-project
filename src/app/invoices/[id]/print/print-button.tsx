"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PrintButton() {
  return (
    <Button
      variant="primary"
      size="sm"
      onClick={() => window.print()}
      leftIcon={<Printer className="h-4 w-4" />}
    >
      Print / Save as PDF
    </Button>
  );
}
