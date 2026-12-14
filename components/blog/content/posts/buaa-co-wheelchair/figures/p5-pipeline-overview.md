```tikz 五级流水线数据通路概览图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >={Stealth[length=4.2pt, width=3.2pt]},
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.8pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  preg/.style={draw=black, fill=white, line width=0.9pt},
  lbl/.style={font=\scriptsize\sffamily},
  sig/.style={font=\tiny\ttfamily},
  stage/.style={font=\small\sffamily\bfseries}
]

% ==========================================
% Stage Headers
% ==========================================
\node[stage] at (1.5, 4.65) {IF};
\node[stage] at (5.3, 4.65) {ID};
\node[stage] at (9.05, 4.65) {EX};
\node[stage] at (12.4, 4.65) {MEM};
\node[stage] at (15.05, 4.65) {WB};

% ==========================================
% Pipeline Registers
% ==========================================
\foreach \x/\name in {3.25/{IF/ID}, 7.15/{ID/EX}, 10.55/{EX/MEM}, 13.85/{MEM/WB}} {
  \draw[preg] (\x, -1.65) rectangle (\x + 0.4, 3.6);
  \node[font=\tiny\sffamily\bfseries, anchor=south] at (\x + 0.2, 3.64) {\name};
}

% ==========================================
% IF Stage (0 .. 3.25)
% ==========================================
\draw[block] (0.1, 0.95) -- (0.1, 1.85) -- (0.5, 1.62) -- (0.5, 1.18) -- cycle;
\draw[block] (0.85, 0.95) rectangle (1.35, 1.85);
\node[lbl] at (1.1, 1.42) {PC};
\draw[line width=0.5pt] (1.02, 0.95) -- (1.1, 1.1) -- (1.18, 0.95);
\draw[bus] (0.5, 1.4) -- (0.85, 1.4);

\draw[block] (1.85, 2.45) rectangle (2.35, 2.9);
\node[lbl] at (2.1, 2.675) {$+4$};
\draw[bus] (1.35, 1.4) -- (1.55, 1.4) -- (1.55, 2.675) -- (1.85, 2.675);
\fill (1.55, 1.4) circle (1.4pt);

\draw[bus] (2.35, 2.675) -- (3.25, 2.675);
\fill (2.6, 2.675) circle (1.4pt);
\draw[bus] (2.6, 2.675) -- (2.6, 3.25) -- (-0.25, 3.25) -- (-0.25, 1.62) -- (0.1, 1.62);
\node[sig, anchor=south] at (2.92, 2.68) {pc};

\draw[block] (1.85, 0.4) rectangle (2.5, 1.4);
\node[lbl] at (2.175, 0.9) {IM};
\draw[bus] (1.55, 1.4) -- (1.55, 0.9) -- (1.85, 0.9);
\draw[bus] (2.5, 0.9) -- (3.25, 0.9);
\node[sig, anchor=south] at (2.88, 0.91) {instr};

% ==========================================
% ID Stage (3.65 .. 7.15)
% ==========================================
\draw[block] (4.15, 1.65) rectangle (5.05, 2.35);
\node[lbl] at (4.6, 2.0) {DEC};

\draw[block] (5.55, 2.55) rectangle (6.65, 3.2);
\node[lbl] at (6.1, 2.875) {NPC};

\draw[block] (5.15, -0.35) rectangle (6.35, 1.25);
\node[lbl] at (5.75, 0.45) {GRF};
\draw[line width=0.5pt] (5.67, -0.35) -- (5.75, -0.2) -- (5.83, -0.35);

% IF/ID -> pc -> NPC & ID/EX
\draw[bus] (3.65, 2.675) -- (5.55, 2.675);
\fill (5.25, 2.675) circle (1.4pt);
\draw[bus] (5.25, 2.675) -- (5.25, 3.38) -- (7.15, 3.38);
\node[sig, anchor=south] at (6.2, 3.38) {pc};

% IF/ID -> instr -> DEC & ID/EX
\draw[bus] (3.65, 0.9) -- (3.9, 0.9) -- (3.9, 2.0) -- (4.15, 2.0);
\fill (3.9, 0.9) circle (1.4pt);
\draw[bus] (3.9, 0.9) -- (3.9, -1.35) -- (7.15, -1.35);
\node[sig, anchor=south] at (5.9, -1.36) {instr};

% DEC -> instr_id -> ID/EX
\draw[bus] (5.05, 2.0) -- (7.15, 2.0);
\node[sig, anchor=south] at (6.1, 2.0) {instr\_id};

% DEC -> GRF (rs, rt)
\draw[bus] (4.55, 1.65) -- (4.55, 0.65) -- (5.15, 0.65);
\fill (4.55, 1.0) circle (1.4pt);
\draw[bus] (4.55, 1.0) -- (5.15, 1.0);

% GRF -> rs_data, rt_data -> ID/EX
\draw[bus] (6.35, 0.85) -- (7.15, 0.85);
\node[sig, anchor=south] at (6.75, 0.86) {rs\_data};
\draw[bus] (6.35, 0.15) -- (7.15, 0.15);
\node[sig, anchor=south] at (6.75, 0.16) {rt\_data};

% Branch/Jump feedback NPC -> IF MUX
\draw[bus] (6.1, 3.2) -- (6.1, 4.05) -- (-0.55, 4.05) -- (-0.55, 1.18) -- (0.1, 1.18);
\node[sig, anchor=south] at (1.5, 4.05) {pc\_wd, pc\_we};

% ==========================================
% EX Stage (7.55 .. 10.55)
% ==========================================
% ALU
\draw[block] (8.05, 0.05) rectangle (8.9, 1.05);
\node[lbl] at (8.475, 0.55) {ALU};

% EX Ctrl (generates reg_wd, reg_addr from pc, instr_id, instr, alu_res)
\draw[block] (9.15, 1.15) rectangle (9.95, 1.8);
\node[font=\tiny\sffamily, align=center] at (9.55, 1.475) {EX\\[-2pt]Ctrl};

% Forward pc, instr_id, instr
\draw[bus] (7.55, 3.38) -- (10.55, 3.38);
\draw[bus] (7.55, 2.0) -- (10.55, 2.0);
\draw[bus] (7.55, -1.35) -- (10.55, -1.35);

% rs_data -> ALU & forward
\draw[bus] (7.55, 0.85) -- (8.05, 0.85);
\fill (7.75, 0.85) circle (1.4pt);
\draw[bus] (7.75, 0.85) -- (7.75, -0.3) -- (10.55, -0.3);

% rt_data -> ALU & forward
\draw[bus] (7.55, 0.15) -- (8.05, 0.15);
\fill (7.9, 0.15) circle (1.4pt);
\draw[bus] (7.9, 0.15) -- (7.9, -0.65) -- (10.55, -0.65);

% ALU -> alu_res -> EX/MEM & EX Ctrl
\draw[bus] (8.9, 0.55) -- (10.55, 0.55);
\fill (9.02, 0.55) circle (1.4pt);
\draw[bus] (9.02, 0.55) -- (9.02, 1.475) -- (9.15, 1.475);
\node[sig, anchor=south] at (9.55, 0.56) {alu\_res};

% EX Ctrl -> reg_wd, reg_addr -> EX/MEM
\draw[bus] (9.95, 1.6) -- (10.55, 1.6);
\node[sig, anchor=south] at (10.25, 1.61) {reg\_wd};
\draw[bus] (9.95, 1.3) -- (10.08, 1.3) -- (10.08, -1.0) -- (10.55, -1.0);
\node[sig, anchor=south] at (9.6, -1.01) {reg\_addr};

% ==========================================
% MEM Stage (10.95 .. 13.85)
% ==========================================
\draw[block] (11.55, -0.75) rectangle (12.4, 0.5);
\node[lbl] at (11.975, -0.125) {DM};
\draw[line width=0.5pt] (11.895, -0.75) -- (11.975, -0.6) -- (12.055, -0.75);

% MEM MUX for reg_wd (EX/MEM.reg_wd vs mem_data)
\draw[block] (12.8, 0.65) -- (12.8, 1.75) -- (13.2, 1.52) -- (13.2, 0.88) -- cycle;
\node[font=\tiny\sffamily] at (13.0, 1.2) {MUX};

% Forward ONLY pc, reg_wd, reg_addr to MEM/WB
\draw[bus] (10.95, 3.38) -- (13.85, 3.38);
\draw[bus] (10.95, -1.0) -- (13.85, -1.0);

% alu_res -> DM addr, rt_data -> DM wd
\draw[bus] (10.95, 0.55) -- (11.25, 0.55) -- (11.25, 0.15) -- (11.55, 0.15);
\draw[bus] (10.95, -0.65) -- (11.25, -0.65) -- (11.25, -0.35) -- (11.55, -0.35);

% reg_wd -> MEM MUX & mem_data -> MEM MUX -> MEM/WB
\draw[bus] (10.95, 1.6) -- (12.8, 1.6);
\draw[bus] (12.4, -0.125) -- (12.6, -0.125) -- (12.6, 0.88) -- (12.8, 0.88);
\node[sig, anchor=south] at (13.52, 1.21) {reg\_wd};
\draw[bus] (13.2, 1.2) -- (13.85, 1.2);

% ==========================================
% WB Stage -> Writeback to GRF
% ==========================================
\draw[bus] (14.25, 1.2) -- (15.1, 1.2) -- (15.1, -1.95) -- (4.9, -1.95) -- (4.9, 0.3) -- (5.15, 0.3);
\node[sig, anchor=south] at (10.0, -1.96) {reg\_wd};

\draw[bus] (14.25, -1.0) -- (14.8, -1.0) -- (14.8, -2.3) -- (4.7, -2.3) -- (4.7, -0.08) -- (5.15, -0.08);
\node[sig, anchor=north] at (10.0, -2.31) {reg\_addr (0 = disable)};

\end{tikzpicture}
```
