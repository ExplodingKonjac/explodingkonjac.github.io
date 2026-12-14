```tikz Controlled buffer 元件外观与 CMOS 传输门原理图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  lbl/.style={font=\small\sffamily}
]

% ==========================================
% Left Column: Controlled Buffer Symbol
% ==========================================
\node[port, anchor=east] (sym_in) at (0.6, 0.0) {in};
\node[port, anchor=west] (sym_out) at (3.4, 0.0) {out};
\node[port, anchor=north] (sym_ctrl) at (2.0, -1.0) {ctrl};

% Buffer triangle
\draw[block] (1.5, -0.55) -- (1.5, 0.55) -- (2.55, 0.0) -- cycle;

% Connections
\draw[wire] (sym_in.east) -- (1.5, 0.0);
\draw[wire] (2.55, 0.0) -- (sym_out.west);
\draw[wire] (sym_ctrl.north) -- (2.0, -0.29);

\node[lbl] at (2.0, -1.95) {(a) Symbol};

% ==========================================
% Vertical Divider
% ==========================================
\draw[dashed, line width=0.5pt] (4.25, -2.1) -- (4.25, 1.8);

% ==========================================
% Right Column: Parallel MOS (Transmission Gate)
% ==========================================
\node[port, anchor=east] (tg_in) at (5.45, 0.0) {in};
\node[port, anchor=west] (tg_out) at (9.95, 0.0) {out};
\node[port, anchor=east] (tg_ctrl) at (5.45, -1.35) {ctrl};

% Input trunk & split
\coordinate (tg_split) at (6.35, 0.0);
\draw[line width=0.8pt] (tg_in.east) -- (tg_split);
\fill (tg_split) circle (1.5pt);

% --- Top Branch: PMOS ---
\draw[line width=0.8pt] (tg_split) -- (6.35, 0.8) -- (7.4, 0.8) -- (7.4, 0.96);
\draw[line width=0.8pt] (7.3, 0.96) -- (8.2, 0.96); % channel
\draw[line width=0.8pt] (8.1, 0.96) -- (8.1, 0.8) -- (9.15, 0.8) -- (9.15, 0.0);
\draw[line width=0.8pt] (7.3, 1.07) -- (8.2, 1.07); % gate bar
\draw[fill=white, line width=0.7pt] (7.75, 1.15) circle (2.2pt); % PMOS bubble
\node[font=\scriptsize\sffamily, anchor=west] at (8.3, 1.05) {PMOS};

% --- Bottom Branch: NMOS ---
\draw[line width=0.8pt] (tg_split) -- (6.35, -0.8) -- (7.4, -0.8) -- (7.4, -0.96);
\draw[line width=0.8pt] (7.3, -0.96) -- (8.2, -0.96); % channel
\draw[line width=0.8pt] (8.1, -0.96) -- (8.1, -0.8) -- (9.15, -0.8) -- (9.15, 0.0);
\draw[line width=0.8pt] (7.3, -1.07) -- (8.2, -1.07); % gate bar
\node[font=\scriptsize\sffamily, anchor=west] at (8.3, -1.05) {NMOS};

% Output merge
\fill (9.15, 0.0) circle (1.5pt);
\draw[wire] (9.15, 0.0) -- (tg_out.west);

% --- Control & Inverter ---
\draw[line width=0.8pt] (tg_ctrl.east) -- (7.75, -1.35) -- (7.75, -1.07);
\fill (5.85, -1.35) circle (1.5pt);

% Wire up to inverter (with white halo crossing tg_in)
\draw[line width=0.8pt] (5.85, -1.35) -- (5.85, -0.15);
\draw[line width=2.4pt, white] (5.85, -0.12) -- (5.85, 0.12);
\draw[line width=0.8pt] (5.85, -0.15) -- (5.85, 1.42) -- (6.45, 1.42);

% Inverter (NOT gate)
\draw[block] (6.45, 1.22) -- (6.45, 1.62) -- (6.85, 1.42) -- cycle;
\draw[fill=white, line width=0.7pt] (6.91, 1.42) circle (2.0pt);

% Inverter output to PMOS gate
\draw[line width=0.8pt] (6.97, 1.42) -- (7.75, 1.42) -- (7.75, 1.23);

\node[lbl] at (7.75, -1.95) {(b) CMOS Transmission Gate};

\end{tikzpicture}
```
