/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { FileText, Upload, Copy, Download, Sparkles, Loader2, Trash2 } from "lucide-react";
import { cn } from "@/src/lib/utils";
import ExamProcessor from "./components/ExamProcessor";

export default function App() {
  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-primary-cyan text-white py-4 px-6 flex justify-between items-center shadow-md z-10">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold uppercase tracking-widest">
            AI EXAM FORMATTER v2.0
          </h1>
        </div>
        
        <div className="bg-white/10 px-3 py-1.5 rounded border border-red-500/30 font-bold">
          <span className="text-red-100">Created by: </span>
          <span className="text-[#ff3333] underline font-black">
            Mr. Phạm Văn Quảng
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden bg-white">
        <ExamProcessor />
      </main>

      {/* Footer */}
      <footer className="bg-[#f1f1f1] py-2.5 px-6 border-t border-[#ddd] text-[11px] text-[#666] flex justify-between items-center">
        <div>Định dạng xuất: A4, Lề 1.5cm, Cỡ chữ 13, Dãn dòng 1cm, Times New Roman</div>
        <div className="font-medium">Hệ thống AI xử lý ngôn ngữ tự động</div>
      </footer>
    </div>
  );
}
