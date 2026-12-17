import React from 'react';
import { QuestionRecord } from '../types';

export const QuestionDiagram: React.FC<{ question: QuestionRecord }> = ({ question }) => {
  if (question.diagramUrl) {
    return (
      <div className="my-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B192C] p-3">
        <img
          src={question.diagramUrl}
          alt={`Diagram for ${question.subjectName} ${question.year} Question ${question.questionNumber}`}
          referrerPolicy="no-referrer"
          className="max-h-56 mx-auto rounded-lg object-contain"
        />
      </div>
    );
  }

  if (!question.diagramType) return null;

  return (
    <div className="my-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B192C] p-4 flex flex-col items-center">
      {question.diagramType === 'circuit_ohms' && (
        <svg viewBox="0 0 320 130" className="w-full max-w-xs h-32 text-[#102A43] dark:text-slate-100" aria-label="Circuit diagram showing 12V potential difference across a 4 ohm resistor">
          <rect x="40" y="25" width="240" height="80" rx="6" fill="none" stroke="currentColor" strokeWidth="2.5" />
          {/* Battery symbol on left */}
          <rect x="30" y="52" width="20" height="26" className="fill-[#F8FAFC] dark:fill-[#0B192C]" />
          <line x1="28" y1="58" x2="52" y2="58" stroke="#1261B5" strokeWidth="3" />
          <line x1="34" y1="70" x2="46" y2="70" stroke="#1261B5" strokeWidth="3" />
          <text x="12" y="68" fontSize="11" fontWeight="700" fill="#1261B5">12 V</text>
          {/* Resistor symbol on top */}
          <rect x="115" y="14" width="90" height="22" rx="4" fill="#EAF3FF" stroke="#1261B5" strokeWidth="2" />
          <text x="160" y="29" textAnchor="middle" fontSize="12" fontWeight="700" fill="#102A43">R = 4 Ω</text>
          {/* Current arrow */}
          <path d="M135 105 H185" stroke="#FFC928" strokeWidth="3" />
          <polygon points="185,99 197,105 185,111" fill="#FFC928" />
          <text x="160" y="122" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">Current I = ?</text>
        </svg>
      )}

      {question.diagramType === 'triangle_angles' && (
        <svg viewBox="0 0 280 130" className="w-full max-w-xs h-32 text-[#102A43] dark:text-slate-100" aria-label="Geometry diagram">
          <polygon points="40,105 240,105 160,22" fill="#EAF3FF" fillOpacity="0.45" stroke="#1261B5" strokeWidth="2.5" />
          <text x="72" y="96" fontSize="11" fontWeight="700" fill="currentColor">58°</text>
          <text x="196" y="96" fontSize="11" fontWeight="700" fill="currentColor">74°</text>
          <text x="155" y="44" fontSize="11" fontWeight="700" fill="#1261B5">?</text>
        </svg>
      )}

      {question.diagramType === 'cell_diagram' && (
        <svg viewBox="0 0 260 130" className="w-full max-w-xs h-28 text-[#102A43] dark:text-slate-100" aria-label="Eukaryotic cell organelle diagram">
          <ellipse cx="130" cy="65" rx="95" ry="48" fill="#EAF3FF" fillOpacity="0.4" stroke="#1261B5" strokeWidth="2" />
          <circle cx="95" cy="62" r="20" fill="#FFC928" fillOpacity="0.35" stroke="#102A43" strokeWidth="1.5" />
          <text x="95" y="66" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">Nucleus</text>
          <ellipse cx="165" cy="70" rx="26" ry="12" fill="#1261B5" fillOpacity="0.2" stroke="#1261B5" strokeWidth="1.8" />
          <path d="M146 70 Q155 62 165 70 T184 70" fill="none" stroke="#1261B5" strokeWidth="1.5" />
          <text x="165" y="96" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1261B5">ATP Organelle</text>
        </svg>
      )}

      {question.diagramType === 'supply_demand' && (
        <svg viewBox="0 0 280 140" className="w-full max-w-xs h-32 text-[#102A43] dark:text-slate-100" aria-label="Demand and supply axes diagram">
          <line x1="45" y1="15" x2="45" y2="115" stroke="currentColor" strokeWidth="2" />
          <line x1="45" y1="115" x2="245" y2="115" stroke="currentColor" strokeWidth="2" />
          <line x1="65" y1="25" x2="215" y2="100" stroke="#1261B5" strokeWidth="2.5" />
          <text x="218" y="104" fontSize="11" fontWeight="700" fill="#1261B5">D</text>
          <text x="15" y="65" fontSize="10" fontWeight="600" fill="currentColor">Price</text>
          <text x="135" y="132" fontSize="10" fontWeight="600" fill="currentColor">Quantity</text>
        </svg>
      )}
    </div>
  );
};
