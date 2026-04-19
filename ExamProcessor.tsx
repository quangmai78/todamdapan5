import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Upload, Copy, Download, Sparkles, Loader2, Trash2, FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/src/lib/utils";
import { processExam } from "@/src/services/gemini";
import * as mammoth from "mammoth";
import { Document, Packer, Paragraph, TextRun, AlignmentType } from "docx";
import { saveAs } from "file-saver";
import confetti from "canvas-confetti";

// PDF.js setup
import * as pdfjsLib from "pdfjs-dist";
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

export default function ExamProcessor() {
  const [inputText, setInputText] = useState("");
  const [processedContent, setProcessedContent] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileData, setFileData] = useState<{ mimeType: string; data: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setError(null);
    setProcessedContent("");

    const reader = new FileReader();

    if (file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      // DOCX
      reader.onload = async (event) => {
        const arrayBuffer = event.target?.result as ArrayBuffer;
        try {
          const result = await mammoth.extractRawText({ arrayBuffer });
          setInputText(result.value);
        } catch (err) {
          setError("Không thể đọc file DOCX. Vui lòng thử lại.");
        }
      };
      reader.readAsArrayBuffer(file);
    } else if (file.type === "application/pdf") {
      // PDF
      reader.onload = async (event) => {
        const arrayBuffer = event.target?.result as ArrayBuffer;
        try {
          const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          let fullText = "";
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map((item: any) => item.str).join(" ");
            fullText += pageText + "\n";
          }
          setInputText(fullText);
        } catch (err) {
          setError("Không thể đọc file PDF. Vui lòng thử lại.");
        }
      };
      reader.readAsArrayBuffer(file);
    } else if (file.type.startsWith("image/")) {
      // Image (JPEG, PNG)
      reader.onload = (event) => {
        const base64 = (event.target?.result as string).split(",")[1];
        setFileData({ mimeType: file.type, data: base64 });
        setInputText("[Hình ảnh đã được tải lên - Sẵn sàng xử lý]");
      };
      reader.readAsDataURL(file);
    } else {
      setError("Định dạng file không được hỗ trợ. Vui lòng tải lên PDF, DOCX hoặc Hình ảnh.");
    }
  };

  const handleProcess = async () => {
    if (!inputText && !fileData) {
      setError("Vui lòng nhập văn bản hoặc tải lên file đề thi.");
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const content = fileData || inputText;
      const result = await processExam(content);
      setProcessedContent(result || "");
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ["#0d9488", "#14b8a6", "#ef4444"]
      });
    } catch (err) {
      console.error(err);
      setError("Có lỗi xảy ra trong quá trình xử lý. Vui lòng thử lại.");
    } finally {
      setIsProcessing(false);
    }
  };

  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleCopy = () => {
    // Remove <correct> tags for plain text copy
    const plainText = processedContent.replace(/<correct>/g, "").replace(/<\/correct>/g, "");
    navigator.clipboard.writeText(plainText);
    showToast("Đã sao chép nội dung!");
  };

  const handleDownloadDocx = async () => {
    if (!processedContent) return;

    // Split by lines to preserve vertical structure
    const lines = processedContent.split(/\r?\n/);
    
    const paragraphs = lines.map(line => {
      // Split each line by <correct> tags to create TextRuns
      const parts = line.split(/(<correct>.*?<\/correct>)/gs);
      
      const children = parts.map(part => {
        if (part.startsWith("<correct>")) {
          const text = part.replace("<correct>", "").replace("</correct>", "");
          return new TextRun({
            text: text,
            bold: true,
            color: "8B0000", // Dark Red
            size: 26, // 13pt
            font: "Times New Roman",
          });
        } else {
          return new TextRun({
            text: part,
            size: 26, // 13pt
            font: "Times New Roman",
          });
        }
      });

      return new Paragraph({
        children: children,
        spacing: { 
          line: 567, // 1cm approx (567 twips)
          lineRule: "exact",
          before: 0,
          after: 0
        },
      });
    });

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: 850, // 1.5cm approx
                bottom: 850,
                left: 850,
                right: 850,
              },
            },
          },
          children: paragraphs,
        },
      ],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, fileName ? `processed_${fileName.split('.')[0]}.docx` : "de_thi_da_to_dam.docx");
  };

  const clearAll = () => {
    setInputText("");
    setProcessedContent("");
    setFileName(null);
    setFileData(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 h-full">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className={cn(
              "fixed bottom-12 left-1/2 -translate-x-1/2 px-6 py-3 rounded shadow-2xl z-50 flex items-center gap-2 font-bold uppercase text-xs tracking-wider",
              toast.type === "success" ? "bg-primary-cyan text-white" : "bg-accent-red text-white"
            )}
          >
            {toast.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Left Panel: Input (Workspace) */}
      <div className="flex flex-col border-r-2 border-light-cyan bg-[#fafdfd] p-5 overflow-hidden">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-sm font-bold text-dark-cyan uppercase flex items-center gap-2">
            Vùng làm việc
            <span className="text-[10px] bg-light-cyan text-dark-cyan px-1.5 py-0.5 rounded border border-primary-cyan">Input Area</span>
          </h2>
          {(inputText || fileName) && (
            <button 
              onClick={clearAll}
              className="text-accent-red hover:text-dark-red text-[11px] font-bold uppercase flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Xóa
            </button>
          )}
        </div>

        {/* File Upload Area */}
        <div 
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "border-2 border-dashed rounded-lg p-5 mb-4 text-center cursor-pointer transition-all bg-white",
            fileName ? "border-primary-cyan bg-light-cyan/30" : "border-primary-cyan/40 hover:border-primary-cyan hover:bg-light-cyan/10"
          )}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            className="hidden" 
            accept=".pdf,.docx,.jpg,.jpeg,.png"
          />
          {fileName ? (
            <div className="flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-primary-cyan" />
              <p className="text-dark-cyan font-bold text-sm truncate max-w-[200px]">{fileName}</p>
            </div>
          ) : (
            <div className="text-dark-cyan text-sm font-medium">
              Kéo & thả file hoặc chọn tệp (Scan, PDF, JPEG, DOCX)
            </div>
          )}
        </div>

        <div className="relative flex-1 flex flex-col min-h-0">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Dán nội dung đề thi tại đây..."
            className="flex-1 w-full p-4 rounded border border-border-color focus:border-primary-cyan outline-none resize-none text-sm text-[#333] placeholder:text-slate-300 transition-all bg-white"
          />
        </div>

        <div className="mt-4">
          <button
            onClick={handleProcess}
            disabled={isProcessing || (!inputText && !fileData)}
            className={cn(
              "w-full py-3 rounded font-bold text-white uppercase text-sm tracking-wider transition-all active:scale-[0.98]",
              isProcessing 
                ? "bg-slate-400 cursor-not-allowed" 
                : "bg-primary-cyan hover:bg-dark-cyan shadow-sm"
            )}
          >
            {isProcessing ? (
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang xử lý...
              </div>
            ) : (
              "Tô đậm đáp án đúng (AI)"
            )}
          </button>
        </div>

        {error && (
          <div className="mt-3 p-2.5 bg-red-50 border border-red-100 rounded text-accent-red text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            {error}
          </div>
        )}
      </div>

      {/* Right Panel: Output (Output Area) */}
      <div className="flex flex-col bg-[#f0f4f4] p-5 overflow-hidden">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-sm font-bold text-dark-cyan uppercase flex items-center gap-2">
            Bản xem trước DOCX (A4)
            <span className="text-[10px] bg-light-cyan text-dark-cyan px-1.5 py-0.5 rounded border border-primary-cyan">Standard Output</span>
          </h2>
          <div className="flex gap-2">
            <button
              onClick={handleCopy}
              disabled={!processedContent}
              className="px-3 py-1.5 bg-white border border-primary-cyan text-primary-cyan rounded text-[11px] font-bold uppercase hover:bg-light-cyan transition-colors disabled:opacity-50"
            >
              Copy Nội Dung
            </button>
            <button
              onClick={handleDownloadDocx}
              disabled={!processedContent}
              className="px-3 py-1.5 bg-[#2e7d32] text-white rounded text-[11px] font-bold uppercase hover:bg-[#1b5e20] transition-colors disabled:opacity-50"
            >
              Tải File .docx
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto relative">
          <div className="a4-preview min-h-full mx-auto w-full max-w-[210mm] relative">
            {!processedContent && !isProcessing && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 p-8 text-center">
                <FileText className="w-16 h-16 mb-4 opacity-10" />
                <p className="text-sm italic">Kết quả sẽ xuất hiện tại đây sau khi xử lý</p>
              </div>
            )}

            {isProcessing && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/60 backdrop-blur-[1px] z-10">
                <Loader2 className="w-8 h-8 text-primary-cyan animate-spin mb-3" />
                <p className="text-dark-cyan font-bold text-xs uppercase tracking-widest">AI đang định dạng...</p>
              </div>
            )}

            <div className="whitespace-pre-wrap">
              {processedContent.split(/(<correct>.*?<\/correct>)/gs).map((part, index) => {
                if (part.startsWith("<correct>")) {
                  return (
                    <strong key={index} className="text-dark-red font-bold">
                      {part.replace("<correct>", "").replace("</correct>", "")}
                    </strong>
                  );
                }
                return <span key={index}>{part}</span>;
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
