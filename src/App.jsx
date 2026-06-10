import { useState, useEffect, useRef, useCallback } from "react";

const GOAL_CONFIG = {
  perder:   { label:"Perder grasa",   icon:"🔥", calMult:0.80, protMult:2.2, carbMult:0.8, fatMult:0.7, fiber:35, tip:"Prioriza proteínas y fibra para saciarte con menos calorías." },
  mantener: { label:"Mantener peso", icon:"⚖️", calMult:1.00, protMult:1.6, carbMult:1.0, fatMult:0.9, fiber:28, tip:"Mantén consistencia y no saltes comidas principales." },
  muscular: { label:"Masa muscular", icon:"💪", calMult:1.10, protMult:2.0, carbMult:1.2, fatMult:1.0, fiber:30, tip:"Consume proteínas e hidratos en las 2h post-entreno." },
  volumen:  { label:"Volumen",       icon:"🏋️", calMult:1.20, protMult:1.8, carbMult:1.4, fatMult:1.1, fiber:30, tip:"Asegúrate de llegar a tu superávit calórico diario." },
  salud:    { label:"Salud general", icon:"🌿", calMult:1.00, protMult:1.4, carbMult:1.0, fatMult:0.9, fiber:38, tip:"Incluye alimentos de todos los colores del arcoíris." },
};

const PLAN_CONFIG = {
  perder:   { meals:[{n:"Desayuno",i:"🌅",items:["Avena con arándanos","Claras de huevo","Café negro"],cal:340},{n:"Almuerzo",i:"☀️",items:["Ensalada de pollo asado","Quinoa con verduras"],cal:480},{n:"Cena",i:"🌙",items:["Merluza al horno","Espárragos salteados"],cal:380},{n:"Snack",i:"🍎",items:["Manzana","Yogur 0%"],cal:120}] },
  mantener: { meals:[{n:"Desayuno",i:"🌅",items:["Tostadas con aguacate","2 huevos revueltos","Zumo de naranja"],cal:420},{n:"Almuerzo",i:"☀️",items:["Pasta integral con atún","Ensalada mixta"],cal:620},{n:"Cena",i:"🌙",items:["Salmón a la plancha","Patata asada","Ensalada verde"],cal:520},{n:"Snack",i:"🍎",items:["Plátano","Puñado de nueces"],cal:180}] },
  muscular: { meals:[{n:"Desayuno",i:"🌅",items:["Avena con leche","Yogur griego 300g","Plátano"],cal:520},{n:"Almuerzo",i:"☀️",items:["Pechuga de pollo 200g","Arroz blanco 150g","Brócoli"],cal:720},{n:"Cena",i:"🌙",items:["Salmón 200g","Patata dulce asada","Espinacas"],cal:600},{n:"Snack",i:"🍎",items:["Batido proteico","Almendras 30g"],cal:280}] },
  volumen:  { meals:[{n:"Desayuno",i:"🌅",items:["Avena 100g","3 huevos revueltos","Tostadas con mantequilla de cacahuete"],cal:680},{n:"Almuerzo",i:"☀️",items:["Ternera 250g","Pasta 180g","Judías verdes"],cal:850},{n:"Cena",i:"🌙",items:["Pechuga 220g","Arroz integral 160g","Mix de verduras"],cal:700},{n:"Snack",i:"🍎",items:["Batido proteico con leche","Plátano con crema de cacahuete"],cal:360}] },
  salud:    { meals:[{n:"Desayuno",i:"🌅",items:["Granola con kéfir","Frutas del bosque","Té verde"],cal:400},{n:"Almuerzo",i:"☀️",items:["Ensalada mediterránea con garbanzos","Pescado azul"],cal:580},{n:"Cena",i:"🌙",items:["Crema de verduras","Lentejas guisadas","Pan integral"],cal:480},{n:"Snack",i:"🍎",items:["Kiwi y naranja","Hummus con crudités"],cal:200}] },
};

const MEAL_EMOJIS = { desayuno:"🌅", almuerzo:"☀️", cena:"🌙", snack:"🍎" };
const ACCENT = { perder:"#FF6B35", mantener:"#5C9CFF", muscular:"#2ECC8F", volumen:"#9B7FFF", salud:"#FFD166" };

function calcMacros(u) {
  const g = GOAL_CONFIG[u.goal];
  const bmr = u.gender === "M"
    ? 10*u.weight + 6.25*u.height - 5*u.age + 5
    : 10*u.weight + 6.25*u.height - 5*u.age - 161;
  const tdee = Math.round(bmr * u.activityMult);
  const calories = Math.round(tdee * g.calMult);
  const protein  = Math.round(u.weight * g.protMult);
  const fat      = Math.round((calories * 0.28) / 9);
  const carbs    = Math.round((calories - protein*4 - fat*9) / 4);
  return { calories, protein, carbs, fat, fiber: g.fiber, tdee, bmr: Math.round(bmr) };
}

const LS = {
  save(user, macros, meals, history) {
    try {
      const today = new Date().toISOString().slice(0,10);
      localStorage.setItem("fa2_user", JSON.stringify(user));
      localStorage.setItem("fa2_macros", JSON.stringify(macros));
      localStorage.setItem("fa2_meals", JSON.stringify(meals));
      localStorage.setItem("fa2_history", JSON.stringify(history));
      localStorage.setItem("fa2_date", today);
    } catch(e) {}
  },
  load() {
    try {
      const user    = JSON.parse(localStorage.getItem("fa2_user"));
      const macros  = JSON.parse(localStorage.getItem("fa2_macros"));
      const history = JSON.parse(localStorage.getItem("fa2_history") || "{}");
      const saved   = localStorage.getItem("fa2_date");
      const today   = new Date().toISOString().slice(0,10);
      if (user && macros) {
        const meals = saved === today ? JSON.parse(localStorage.getItem("fa2_meals") || "[]") : [];
        return { user, macros, meals, history };
      }
    } catch(e) {}
    return null;
  },
  clear() { try { Object.keys(localStorage).filter(k=>k.startsWith("fa2_")).forEach(k=>localStorage.removeItem(k)); } catch(e){} }
};

// ─── STYLES ────────────────────────────────────────────────────────────────
const S = {
  bg:    "var(--color-background-tertiary)",
  card:  "var(--color-background-primary)",
  card2: "var(--color-background-secondary)",
  text:  "var(--color-text-primary)",
  muted: "var(--color-text-secondary)",
  hint:  "var(--color-text-tertiary)",
  bdr:   "var(--color-border-tertiary)",
  bdr2:  "var(--color-border-secondary)",
  r:     "var(--border-radius-lg)",
  rmd:   "var(--border-radius-md)",
};

// ─── TOAST ─────────────────────────────────────────────────────────────────
function Toast({ msg, icon, visible }) {
  return (
    <div style={{
      position:"fixed", bottom:20, right:20, zIndex:9999,
      background: S.card, border:`0.5px solid ${S.bdr2}`,
      borderRadius: S.rmd, padding:"12px 16px",
      display:"flex", alignItems:"center", gap:10,
      fontSize:13, color: S.text,
      boxShadow:"0 4px 20px rgba(0,0,0,0.15)",
      transition:"all 0.3s ease",
      opacity: visible ? 1 : 0,
      transform: visible ? "translateY(0)" : "translateY(20px)",
      pointerEvents: "none",
      maxWidth:320,
    }}>
      <span style={{fontSize:18}}>{icon}</span>
      <span>{msg}</span>
    </div>
  );
}

function useToast() {
  const [toast, setToast] = useState({ msg:"", icon:"✅", visible:false });
  const timerRef = useRef(null);
  const show = useCallback((icon, msg) => {
    clearTimeout(timerRef.current);
    setToast({ icon, msg, visible:true });
    timerRef.current = setTimeout(() => setToast(t => ({...t, visible:false})), 3800);
  }, []);
  return [toast, show];
}

// ─── PROGRESS BAR ──────────────────────────────────────────────────────────
function Bar({ pct, color }) {
  return (
    <div style={{ height:4, background: S.bdr, borderRadius:99, overflow:"hidden", margin:"8px 0 4px" }}>
      <div style={{ height:"100%", width:`${Math.min(pct,100)}%`, background: color, borderRadius:99, transition:"width 0.8s ease" }} />
    </div>
  );
}

// ─── MACRO CARD ────────────────────────────────────────────────────────────
function MacroCard({ label, icon, val, target, unit, color, delay }) {
  const pct = Math.min(Math.round((val/target)*100), 100);
  const over = val > target;
  return (
    <div style={{
      background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r,
      padding:"16px", position:"relative", overflow:"hidden",
      animation:`fadeUp 0.4s ${delay}s ease both`,
    }}>
      <div style={{ position:"absolute", top:0, left:0, right:0, height:3, background: color, borderRadius:`${S.r} ${S.r} 0 0` }} />
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <span style={{ fontSize:11, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.07em", color: S.muted }}>{label}</span>
        <span style={{ fontSize:18 }}>{icon}</span>
      </div>
      <div>
        <span style={{ fontFamily:"var(--font-mono)", fontSize:28, fontWeight:500, color: S.text }}>{val.toLocaleString("es-ES")}</span>
        <span style={{ fontSize:13, color: S.muted }}> {unit}</span>
      </div>
      <Bar pct={pct} color={over ? "var(--color-text-danger)" : color} />
      <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, color: S.hint }}>
        <span>{val}/{target} {unit}</span>
        <span style={{ color: over ? "var(--color-text-danger)" : S.muted, fontWeight: over ? 500 : 400 }}>
          {over ? "⚠ " : ""}{pct}%
        </span>
      </div>
    </div>
  );
}

// ─── ONBOARDING ─────────────────────────────────────────────────────────────
const GOALS = [
  { k:"perder",   icon:"🔥", name:"Perder grasa",   desc:"Déficit calórico" },
  { k:"mantener", icon:"⚖️", name:"Mantener peso", desc:"Mantenimiento" },
  { k:"muscular", icon:"💪", name:"Masa muscular",  desc:"Superávit ligero" },
  { k:"volumen",  icon:"🏋️", name:"Volumen",        desc:"Superávit alto" },
  { k:"salud",    icon:"🌿", name:"Salud general",  desc:"Dieta equilibrada" },
];
const ACTIVITIES = [
  { k:"sedentario", icon:"🛋️", name:"Sedentario",        freq:"Trabajo de escritorio, sin deporte", mult:1.2 },
  { k:"ligero",     icon:"🚶", name:"Actividad ligera",   freq:"Deporte 1-3 días/semana", mult:1.375 },
  { k:"moderado",   icon:"🏃", name:"Moderado",           freq:"Deporte 3-5 días/semana", mult:1.55 },
  { k:"activo",     icon:"⚡", name:"Muy activo",          freq:"Deporte intenso 6-7 días", mult:1.725 },
  { k:"extremo",    icon:"🏅", name:"Atleta",             freq:"Entrenamiento profesional diario", mult:1.9 },
];

function Onboarding({ onDone }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ name:"", age:"", gender:"", height:"", weight:"", target:"", goal:"", activity:"", activityMult:null });
  const [errs, setErrs] = useState({});
  const acc = form.goal ? ACCENT[form.goal] : "#2ECC8F";

  const set = (k, v) => { setForm(f => ({...f, [k]:v})); setErrs(e => ({...e, [k]:""})); };

  const validate = () => {
    const e = {};
    if (step === 0) {
      if (!form.name.trim()) e.name = "Escribe tu nombre";
    }
    if (step === 1) {
      if (!form.age || +form.age < 14) e.age = "Edad no válida";
      if (!form.gender) e.gender = "Selecciona sexo";
      if (!form.height || +form.height < 100) e.height = "Altura no válida";
      if (!form.weight || +form.weight < 30) e.weight = "Peso no válido";
      if (!form.target || +form.target < 30) e.target = "Peso objetivo no válido";
    }
    if (step === 2 && !form.goal) e.goal = "Selecciona un objetivo";
    if (step === 3 && !form.activity) e.activity = "Selecciona tu nivel";
    setErrs(e);
    return Object.keys(e).length === 0;
  };

  const next = () => { if (validate()) setStep(s => s+1); };
  const prev = () => setStep(s => s-1);

  const finish = () => {
    if (!validate()) return;
    const user = {
      name: form.name.trim(), age:+form.age, gender:form.gender,
      height:+form.height, weight:+form.weight, targetWeight:+form.target,
      goal:form.goal, activity:form.activity, activityMult:form.activityMult,
    };
    onDone(user);
  };

  const inputStyle = {
    width:"100%", padding:"10px 12px", fontSize:14,
    background: S.card2, border:`0.5px solid ${S.bdr2}`,
    borderRadius: S.rmd, color: S.text, fontFamily:"inherit",
  };
  const errStyle = { fontSize:11, color:"var(--color-text-danger)", marginTop:4 };
  const labelStyle = { fontSize:12, fontWeight:500, color: S.muted, textTransform:"uppercase", letterSpacing:"0.05em", display:"block", marginBottom:6 };

  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", padding:24, background: S.bg }}>
      <div style={{ width:"100%", maxWidth:480 }}>

        {/* Brand */}
        <div style={{ textAlign:"center", marginBottom:32 }}>
          <div style={{ fontSize:36, marginBottom:8 }}>🍽️</div>
          <h1 style={{ fontSize:22, fontWeight:500, color: S.text, margin:0 }}>Food Analyzer</h1>
          <p style={{ fontSize:13, color: S.muted, marginTop:4 }}>Analiza tus comidas con IA · 100% gratuito</p>
        </div>

        {/* Step dots */}
        <div style={{ display:"flex", gap:6, marginBottom:22 }}>
          {[0,1,2,3].map(i => (
            <div key={i} style={{ flex:1, height:3, borderRadius:99, background: i < step ? acc : i === step ? acc : S.bdr, opacity: i > step ? 0.3 : 1, transition:"all 0.3s" }} />
          ))}
        </div>

        {/* Card */}
        <div style={{ background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r, padding:28 }}>

          {/* STEP 0: Nombre */}
          {step === 0 && (
            <div>
              <h2 style={{ fontSize:18, fontWeight:500, marginBottom:4, color: S.text }}>Bienvenido 👋</h2>
              <p style={{ fontSize:13, color: S.muted, marginBottom:20 }}>Crea tu perfil nutricional gratuito</p>
              <div style={{ marginBottom:16 }}>
                <label style={labelStyle}>Tu nombre</label>
                <input style={inputStyle} value={form.name} onChange={e=>set("name",e.target.value)} placeholder="Carlos García" autoFocus />
                {errs.name && <div style={errStyle}>{errs.name}</div>}
              </div>
              <div style={{ background: S.card2, border:`0.5px solid ${S.bdr}`, borderRadius: S.rmd, padding:"12px 14px", fontSize:12, color: S.muted, lineHeight:1.6, marginBottom:20 }}>
                <strong style={{ color: S.text }}>🤖 IA integrada y gratuita</strong><br/>
                El análisis de tus fotos lo realiza Claude (Anthropic) directamente en esta página. Sin registros externos, sin API keys, sin coste.
              </div>
              <button onClick={next} style={{ width:"100%", padding:"11px", background: acc, color:"#fff", border:"none", borderRadius: S.rmd, fontSize:14, fontWeight:500, cursor:"pointer" }}>
                Continuar →
              </button>
            </div>
          )}

          {/* STEP 1: Datos físicos */}
          {step === 1 && (
            <div>
              <h2 style={{ fontSize:18, fontWeight:500, marginBottom:4, color: S.text }}>Datos físicos</h2>
              <p style={{ fontSize:13, color: S.muted, marginBottom:20 }}>Para calcular tus macros y calorías objetivo personalizados</p>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:12 }}>
                <div>
                  <label style={labelStyle}>Edad</label>
                  <input style={inputStyle} type="number" value={form.age} onChange={e=>set("age",e.target.value)} placeholder="28" min="14" max="99"/>
                  {errs.age && <div style={errStyle}>{errs.age}</div>}
                </div>
                <div>
                  <label style={labelStyle}>Sexo</label>
                  <select style={inputStyle} value={form.gender} onChange={e=>set("gender",e.target.value)}>
                    <option value="">Seleccionar…</option>
                    <option value="M">Hombre</option>
                    <option value="F">Mujer</option>
                    <option value="O">Otro</option>
                  </select>
                  {errs.gender && <div style={errStyle}>{errs.gender}</div>}
                </div>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:12 }}>
                <div>
                  <label style={labelStyle}>Altura (cm)</label>
                  <input style={inputStyle} type="number" value={form.height} onChange={e=>set("height",e.target.value)} placeholder="175"/>
                  {errs.height && <div style={errStyle}>{errs.height}</div>}
                </div>
                <div>
                  <label style={labelStyle}>Peso actual (kg)</label>
                  <input style={inputStyle} type="number" value={form.weight} onChange={e=>set("weight",e.target.value)} placeholder="78" step="0.1"/>
                  {errs.weight && <div style={errStyle}>{errs.weight}</div>}
                </div>
              </div>
              <div style={{ marginBottom:16 }}>
                <label style={labelStyle}>Peso objetivo (kg)</label>
                <input style={inputStyle} type="number" value={form.target} onChange={e=>set("target",e.target.value)} placeholder="72" step="0.1"/>
                {errs.target && <div style={errStyle}>{errs.target}</div>}
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <button onClick={prev} style={{ padding:"11px 18px", background:"transparent", border:`0.5px solid ${S.bdr2}`, borderRadius: S.rmd, fontSize:14, color: S.muted, cursor:"pointer" }}>← Atrás</button>
                <button onClick={next} style={{ flex:1, padding:"11px", background: acc, color:"#fff", border:"none", borderRadius: S.rmd, fontSize:14, fontWeight:500, cursor:"pointer" }}>Continuar →</button>
              </div>
            </div>
          )}

          {/* STEP 2: Objetivo */}
          {step === 2 && (
            <div>
              <h2 style={{ fontSize:18, fontWeight:500, marginBottom:4, color: S.text }}>¿Cuál es tu objetivo?</h2>
              <p style={{ fontSize:13, color: S.muted, marginBottom:16 }}>La IA adapta tus macros, plan y consejos según tu meta</p>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(120px,1fr))", gap:8, marginBottom:16 }}>
                {GOALS.map(g => (
                  <div key={g.k} onClick={() => set("goal", g.k)} style={{
                    background: form.goal === g.k ? S.card2 : S.card2,
                    border: `${form.goal === g.k ? "2px" : "0.5px"} solid ${form.goal === g.k ? ACCENT[g.k] : S.bdr}`,
                    borderRadius: S.rmd, padding:"14px 10px", textAlign:"center", cursor:"pointer",
                    transition:"all 0.18s",
                  }}>
                    <div style={{ fontSize:24, marginBottom:6 }}>{g.icon}</div>
                    <div style={{ fontSize:12, fontWeight:500, color: S.text }}>{g.name}</div>
                    <div style={{ fontSize:10, color: S.muted, marginTop:2 }}>{g.desc}</div>
                  </div>
                ))}
              </div>
              {errs.goal && <div style={errStyle}>{errs.goal}</div>}
              <div style={{ display:"flex", gap:10, marginTop:8 }}>
                <button onClick={prev} style={{ padding:"11px 18px", background:"transparent", border:`0.5px solid ${S.bdr2}`, borderRadius: S.rmd, fontSize:14, color: S.muted, cursor:"pointer" }}>← Atrás</button>
                <button onClick={next} style={{ flex:1, padding:"11px", background: acc, color:"#fff", border:"none", borderRadius: S.rmd, fontSize:14, fontWeight:500, cursor:"pointer" }}>Continuar →</button>
              </div>
            </div>
          )}

          {/* STEP 3: Actividad */}
          {step === 3 && (
            <div>
              <h2 style={{ fontSize:18, fontWeight:500, marginBottom:4, color: S.text }}>Nivel de actividad</h2>
              <p style={{ fontSize:13, color: S.muted, marginBottom:16 }}>Fórmula Mifflin–St Jeor para calcular tu gasto calórico real</p>
              <div style={{ display:"flex", flexDirection:"column", gap:7, marginBottom:16 }}>
                {ACTIVITIES.map(a => (
                  <div key={a.k} onClick={() => { set("activity", a.k); set("activityMult", a.mult); }} style={{
                    display:"flex", alignItems:"center", gap:12,
                    background: S.card2, padding:"12px 14px",
                    border: `${form.activity === a.k ? "2px" : "0.5px"} solid ${form.activity === a.k ? acc : S.bdr}`,
                    borderRadius: S.rmd, cursor:"pointer", transition:"all 0.18s",
                  }}>
                    <span style={{ fontSize:20, width:26, flexShrink:0 }}>{a.icon}</span>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13, fontWeight:500, color: S.text }}>{a.name}</div>
                      <div style={{ fontSize:11, color: S.muted }}>{a.freq}</div>
                    </div>
                    <span style={{ fontSize:12, fontWeight:500, color: acc }}>×{a.mult}</span>
                  </div>
                ))}
              </div>
              {errs.activity && <div style={errStyle}>{errs.activity}</div>}
              <div style={{ display:"flex", gap:10 }}>
                <button onClick={prev} style={{ padding:"11px 18px", background:"transparent", border:`0.5px solid ${S.bdr2}`, borderRadius: S.rmd, fontSize:14, color: S.muted, cursor:"pointer" }}>← Atrás</button>
                <button onClick={finish} style={{ flex:1, padding:"11px", background: acc, color:"#fff", border:"none", borderRadius: S.rmd, fontSize:14, fontWeight:500, cursor:"pointer" }}>🚀 Empezar mi plan</button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ─── ANALYZER ─────────────────────────────────────────────────────────────
function Analyzer({ user, macros, onMealAdded, showToast }) {
  const [fileB64, setFileB64]     = useState(null);
  const [fileMime, setFileMime]   = useState("image/jpeg");
  const [preview, setPreview]     = useState(null);
  const [mealType, setMealType]   = useState("desayuno");
  const [status, setStatus]       = useState(null); // null | "loading" | "done" | "error"
  const [result, setResult]       = useState(null);
  const dropRef = useRef(null);
  const acc = ACCENT[user.goal];

  const handleFile = (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    setFileMime(file.type);
    const reader = new FileReader();
    reader.onload = ev => {
      const url = ev.target.result;
      setPreview(url);
      setFileB64(url.split(",")[1]);
      setResult(null);
      setStatus(null);
    };
    reader.readAsDataURL(file);
  };

  const onDrop = (e) => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); };
  const onDragOver = (e) => e.preventDefault();

  const clear = () => { setFileB64(null); setPreview(null); setResult(null); setStatus(null); };

  const analyze = async () => {
    if (!fileB64) return;
    setStatus("loading");
    setResult(null);

    const gc = GOAL_CONFIG[user.goal];
    const prompt = `Eres un nutricionista experto. Analiza la imagen de comida adjunta.

Objetivo del usuario: "${gc.label}". Macros diarios objetivo: ${macros.calories} kcal, ${macros.protein}g proteína, ${macros.carbs}g hidratos, ${macros.fat}g grasas.

Responde ÚNICAMENTE con este JSON sin texto extra ni markdown:
{"foods":[{"name":"nombre en español","grams":número,"calories":número,"protein":número,"carbs":número,"fat":número}],"totals":{"calories":número,"protein":número,"carbs":número,"fat":número,"fiber":número},"advice":"consejo nutricional breve adaptado al objetivo del usuario"}

Si no hay alimentos visibles: {"foods":[],"totals":{"calories":0,"protein":0,"carbs":0,"fat":0,"fiber":0},"advice":"No se detectaron alimentos."}`;

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-opus-4-5",
          max_tokens: 1024,
          messages: [{
            role: "user",
            content: [
              { type:"image", source:{ type:"base64", media_type: fileMime, data: fileB64 } },
              { type:"text", text: prompt },
            ]
          }]
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || `Error ${response.status}`);

      const raw = data.content?.[0]?.text || "";
      const clean = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);

      if (!Array.isArray(parsed.foods)) throw new Error("Respuesta inesperada. Intenta con otra foto.");

      setResult(parsed);
      setStatus("done");
    } catch(err) {
      setStatus("error");
      showToast("❌", err.message.length > 120 ? err.message.slice(0,117)+"…" : err.message);
    }
  };

  const addMeal = () => {
    if (!result) return;
    onMealAdded({ type: mealType, foods: result.foods, totals: result.totals });
    showToast("✅", "¡Comida añadida al registro!");
    clear();
  };

  const TYPES = [
    { k:"desayuno", label:"🌅 Desayuno" },
    { k:"almuerzo", label:"☀️ Almuerzo" },
    { k:"cena",     label:"🌙 Cena" },
    { k:"snack",    label:"🍎 Snack" },
  ];

  return (
    <div style={{ background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r, padding:22, marginBottom:18 }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14 }}>
        <span style={{ fontSize:14, fontWeight:500, color: S.text }}>📸 Analizar comida</span>
        <span style={{ fontSize:11, fontWeight:500, background: S.card2, border:`0.5px solid ${S.bdr}`, color: acc, padding:"3px 9px", borderRadius:99 }}>✨ IA integrada</span>
      </div>

      {/* Drop zone */}
      {!preview && (
        <div ref={dropRef} onDrop={onDrop} onDragOver={onDragOver}
          style={{ border:`2px dashed ${S.bdr2}`, borderRadius: S.rmd, padding:"28px 20px", textAlign:"center", cursor:"pointer", transition:"all 0.2s", position:"relative" }}
          onMouseEnter={e=>e.currentTarget.style.borderColor=acc}
          onMouseLeave={e=>e.currentTarget.style.borderColor=S.bdr2}
        >
          <input type="file" accept="image/*" onChange={e=>handleFile(e.target.files[0])} style={{ position:"absolute", inset:0, opacity:0, cursor:"pointer", width:"100%", height:"100%" }} />
          <div style={{ fontSize:30, marginBottom:8 }}>📷</div>
          <div style={{ fontSize:14, fontWeight:500, color: S.text }}>Toca o arrastra una foto</div>
          <div style={{ fontSize:12, color: S.muted, marginTop:3 }}>La IA identifica alimentos y calcula macros</div>
        </div>
      )}

      {/* Preview */}
      {preview && (
        <div style={{ textAlign:"center", marginBottom:4 }}>
          <img src={preview} alt="preview" style={{ maxHeight:160, maxWidth:"100%", borderRadius: S.rmd, objectFit:"cover", marginBottom:8 }} />
          <br/>
          <button onClick={clear} style={{ fontSize:12, padding:"4px 12px", background:"transparent", border:`0.5px solid ${S.bdr2}`, borderRadius: S.rmd, color: S.muted, cursor:"pointer" }}>✕ Cambiar foto</button>
        </div>
      )}

      {/* Meal type */}
      <div style={{ margin:"12px 0 6px" }}>
        <label style={{ fontSize:11, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.05em", color: S.muted, display:"block", marginBottom:7 }}>Tipo de comida</label>
        <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
          {TYPES.map(t => (
            <button key={t.k} onClick={() => setMealType(t.k)} style={{
              padding:"5px 12px", borderRadius:99, fontSize:12, fontWeight:500, cursor:"pointer",
              border: mealType === t.k ? `1.5px solid ${acc}` : `0.5px solid ${S.bdr2}`,
              background: mealType === t.k ? `${acc}18` : "transparent",
              color: mealType === t.k ? acc : S.muted,
              transition:"all 0.15s",
            }}>{t.label}</button>
          ))}
        </div>
      </div>

      {/* Loading */}
      {status === "loading" && (
        <div style={{ display:"flex", alignItems:"center", gap:10, padding:"11px 14px", background: S.card2, borderRadius: S.rmd, margin:"12px 0", fontSize:13, color: S.muted }}>
          <div style={{ width:15, height:15, border:`2px solid ${S.bdr2}`, borderTopColor: acc, borderRadius:"50%", animation:"spin 0.8s linear infinite", flexShrink:0 }} />
          Claude analizando tu plato…
        </div>
      )}

      {/* Result */}
      {status === "done" && result && (
        <div style={{ background: S.card2, border:`0.5px solid ${S.bdr2}`, borderRadius: S.rmd, padding:14, margin:"12px 0" }}>
          <div style={{ fontSize:11, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.05em", color: acc, marginBottom:10 }}>✅ Alimentos detectados</div>
          {result.foods.length === 0 ? (
            <p style={{ fontSize:13, color: S.muted }}>No se detectaron alimentos. Intenta con una foto más clara.</p>
          ) : (
            <>
              {result.foods.map((f,i) => (
                <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"7px 0", borderBottom:`0.5px solid ${S.bdr}` }}>
                  <div>
                    <div style={{ fontSize:13, fontWeight:500, color: S.text }}>{f.name}</div>
                    <div style={{ fontSize:11, color: S.muted, marginTop:1 }}>~{f.grams}g · P:{f.protein||0}g C:{f.carbs||0}g G:{f.fat||0}g</div>
                  </div>
                  <div style={{ fontSize:14, fontWeight:500, color:"var(--color-text-warning)", flexShrink:0, marginLeft:12 }}>{f.calories} kcal</div>
                </div>
              ))}
              <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:7, margin:"12px 0" }}>
                {[{l:"Calorías",v:result.totals.calories,u:"kcal"},{l:"Proteína",v:result.totals.protein,u:"g"},{l:"Hidratos",v:result.totals.carbs,u:"g"},{l:"Grasas",v:result.totals.fat,u:"g"}].map(p=>(
                  <div key={p.l} style={{ background: S.bg, border:`0.5px solid ${S.bdr}`, borderRadius: S.rmd, padding:"9px 8px", textAlign:"center" }}>
                    <div style={{ fontSize:16, fontWeight:500, color: S.text }}>{p.v}<span style={{fontSize:10,color:S.muted}}>{p.u}</span></div>
                    <div style={{ fontSize:10, color: S.hint, marginTop:2 }}>{p.l}</div>
                  </div>
                ))}
              </div>
              {result.advice && (
                <div style={{ fontSize:12, color: S.muted, lineHeight:1.6, background: S.bg, borderRadius: S.rmd, padding:"9px 12px", marginBottom:10 }}>
                  ✨ {result.advice}
                </div>
              )}
              <button onClick={addMeal} style={{ width:"100%", padding:"11px", background: acc, color:"#fff", border:"none", borderRadius: S.rmd, fontSize:14, fontWeight:500, cursor:"pointer" }}>
                ✅ Añadir al registro de hoy
              </button>
            </>
          )}
        </div>
      )}

      {/* Analyze button */}
      {preview && status !== "loading" && status !== "done" && (
        <button onClick={analyze} style={{ width:"100%", padding:"11px", marginTop:10, background: acc, color:"#fff", border:"none", borderRadius: S.rmd, fontSize:14, fontWeight:500, cursor:"pointer" }}>
          🔍 Analizar con IA
        </button>
      )}
    </div>
  );
}

// ─── DASHBOARD ─────────────────────────────────────────────────────────────
function Dashboard({ user, macros, meals, history, onMealAdded, onReset, showToast }) {
  const [tab, setTab] = useState("hoy");
  const acc = ACCENT[user.goal];
  const gc = GOAL_CONFIG[user.goal];
  const initials = user.name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();

  const consumed = meals.reduce((a,m) => ({
    calories: a.calories + (m.totals.calories||0),
    protein:  a.protein  + (m.totals.protein||0),
    carbs:    a.carbs    + (m.totals.carbs||0),
    fat:      a.fat      + (m.totals.fat||0),
    fiber:    a.fiber    + (m.totals.fiber||0),
  }), { calories:0, protein:0, carbs:0, fat:0, fiber:0 });

  const h = new Date().getHours();
  const greet = h < 12 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches";
  const plan = PLAN_CONFIG[user.goal] || PLAN_CONFIG.mantener;

  const histDays = Object.keys(history).sort().reverse().slice(0, 14);
  const weightDiff = Math.abs(user.weight - user.targetWeight).toFixed(1);
  const weightDir = user.targetWeight < user.weight ? "↓" : "↑";
  const weightPct = Math.min(Math.max(
    Math.abs((user.weight * (user.targetWeight < user.weight ? 1.05 : 0.95)) - user.weight) /
    Math.abs((user.weight * (user.targetWeight < user.weight ? 1.05 : 0.95)) - user.targetWeight) * 100, 5), 95);

  const NAV = [
    { k:"hoy",       label:"Hoy" },
    { k:"historial", label:"Historial" },
    { k:"plan",      label:"Plan" },
    { k:"perfil",    label:"Perfil" },
  ];

  const tabBtn = (k, label) => (
    <button key={k} onClick={() => setTab(k)} style={{
      padding:"6px 14px", borderRadius: S.rmd, fontSize:13, fontWeight:500, cursor:"pointer",
      background: tab === k ? S.card : "transparent",
      border: tab === k ? `0.5px solid ${S.bdr2}` : "0.5px solid transparent",
      color: tab === k ? S.text : S.muted, transition:"all 0.18s",
    }}>{label}</button>
  );

  return (
    <div style={{ minHeight:"100vh", background: S.bg }}>
      {/* Topnav */}
      <div style={{ position:"sticky", top:0, zIndex:100, background: "rgba(0,0,0,0.02)", backdropFilter:"blur(12px)", borderBottom:`0.5px solid ${S.bdr}`, padding:"0 20px", display:"flex", alignItems:"center", justifyContent:"space-between", height:56 }}>
        <div style={{ fontSize:16, fontWeight:500, color: acc }}>🍽️ Food Analyzer</div>
        <div style={{ display:"flex", gap:3, background: S.card2, border:`0.5px solid ${S.bdr}`, borderRadius: S.rmd, padding:3 }}>
          {NAV.map(n => tabBtn(n.k, n.label))}
        </div>
        <div onClick={() => setTab("perfil")} style={{ width:34, height:34, borderRadius:"50%", background: acc, display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:500, color:"#fff", cursor:"pointer" }}>
          {initials}
        </div>
      </div>

      <div style={{ padding:24, maxWidth:1060, margin:"0 auto" }}>

        {/* ── HOY ── */}
        {tab === "hoy" && (
          <div>
            <div style={{ marginBottom:20 }}>
              <h2 style={{ fontSize:20, fontWeight:500, color: S.text }}>{greet}, {user.name.split(" ")[0]} 👋</h2>
              <span style={{ fontSize:11, fontWeight:500, background:`${acc}18`, color: acc, padding:"3px 10px", borderRadius:99, display:"inline-block", marginTop:6 }}>{gc.icon} {gc.label}</span>
            </div>

            {/* Macro cards */}
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))", gap:14, marginBottom:22 }}>
              <MacroCard label="Calorías" icon="🔥" val={consumed.calories} target={macros.calories} unit="kcal" color="var(--color-text-warning)" delay={0} />
              <MacroCard label="Proteínas" icon="💪" val={consumed.protein} target={macros.protein} unit="g" color="var(--color-text-info)" delay={0.06} />
              <MacroCard label="Hidratos" icon="🌾" val={consumed.carbs} target={macros.carbs} unit="g" color="#FFD166" delay={0.12} />
              <MacroCard label="Grasas" icon="🥑" val={consumed.fat} target={macros.fat} unit="g" color="var(--color-text-danger)" delay={0.18} />
              <MacroCard label="Fibra" icon="🌿" val={consumed.fiber} target={macros.fiber} unit="g" color={acc} delay={0.24} />
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"1fr 320px", gap:18 }}>
              <div>
                <Analyzer user={user} macros={macros} onMealAdded={onMealAdded} showToast={showToast} />

                {/* Meals */}
                <div style={{ background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r, padding:"18px 20px" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
                    <span style={{ fontSize:14, fontWeight:500, color: S.text }}>Comidas de hoy</span>
                    <span style={{ fontSize:11, color: S.hint }}>{consumed.calories.toLocaleString("es-ES")} kcal</span>
                  </div>
                  {meals.length === 0 ? (
                    <div style={{ textAlign:"center", padding:"28px 16px", color: S.muted, fontSize:13 }}>
                      <div style={{ fontSize:28, marginBottom:8 }}>🍽️</div>
                      Sube una foto para registrar tu primera comida
                    </div>
                  ) : meals.map((m,i) => (
                    <div key={i} style={{ display:"flex", alignItems:"center", gap:11, padding:"9px 0", borderBottom: i < meals.length-1 ? `0.5px solid ${S.bdr}` : "none" }}>
                      <div style={{ width:38, height:38, borderRadius: S.rmd, background: S.card2, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, flexShrink:0 }}>
                        {MEAL_EMOJIS[m.type] || "🍽️"}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13, fontWeight:500, color: S.text, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                          {m.foods.map(f=>f.name).join(", ")}
                        </div>
                        <div style={{ fontSize:11, color: S.muted, marginTop:1 }}>
                          {m.time} · {m.type} · P:{m.totals.protein}g C:{m.totals.carbs}g G:{m.totals.fat}g
                        </div>
                      </div>
                      <div style={{ fontSize:13, fontWeight:500, color:"var(--color-text-warning)", flexShrink:0 }}>{m.totals.calories} kcal</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right column */}
              <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
                {/* Weight */}
                <div style={{ background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r, padding:"18px 20px" }}>
                  <div style={{ fontSize:14, fontWeight:500, color: S.text, marginBottom:12 }}>Progreso de peso</div>
                  <div style={{ textAlign:"center", padding:"10px 0 14px" }}>
                    <span style={{ fontSize:44, fontWeight:500, color: acc }}>{user.weight.toFixed(1)}</span>
                    <span style={{ fontSize:17, color: S.muted }}> kg</span>
                    <div style={{ marginTop:6 }}>
                      <span style={{ fontSize:12, fontWeight:500, background:`${acc}18`, color: acc, padding:"3px 10px", borderRadius:99 }}>{weightDir} {weightDiff} kg al objetivo</span>
                    </div>
                  </div>
                  <div style={{ fontSize:11, color: S.muted, display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                    <span>Inicio: {(user.weight*(user.targetWeight<user.weight?1.05:0.95)).toFixed(0)} kg</span>
                    <span>Meta: {user.targetWeight} kg</span>
                  </div>
                  <div style={{ height:7, background: S.card2, borderRadius:99, overflow:"visible", position:"relative" }}>
                    <div style={{ height:"100%", width:`${weightPct}%`, background: acc, borderRadius:99, position:"relative", transition:"width 1s ease" }}>
                      <div style={{ position:"absolute", top:"50%", right:-1, width:14, height:14, borderRadius:"50%", background: acc, border:`2px solid ${S.card}`, transform:"translate(50%,-50%)" }} />
                    </div>
                  </div>
                </div>

                {/* Recs */}
                <div style={{ background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r, padding:"18px 20px" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                    <span style={{ fontSize:14, fontWeight:500, color: S.text }}>Recomendaciones</span>
                    <span style={{ fontSize:11, color: acc }}>✨ IA</span>
                  </div>
                  {[
                    consumed.protein < macros.protein * 0.7
                      ? { t:"warn", i:"⚠️", txt:`<strong>Proteínas bajas.</strong> Llevas ${consumed.protein}g de ${macros.protein}g objetivo.` }
                      : { t:"good", i:"✅", txt:`<strong>Proteínas en buen camino.</strong> ${consumed.protein}g / ${macros.protein}g.` },
                    { t:"info", i:"💡", txt:`<strong>Consejo:</strong> ${gc.tip}` },
                    { t:"info", i:"💧", txt:`<strong>Hidratación:</strong> Bebe ${Math.round(user.weight*0.035*10)/10}L de agua hoy.` },
                  ].map((r,i) => (
                    <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:10, padding:"11px 12px", borderRadius: S.rmd, background: S.card2, borderLeft:`3px solid ${r.t==="warn"?"var(--color-border-warning)":r.t==="good"?acc:"var(--color-border-info)"}`, marginBottom:8, borderTopLeftRadius:0, borderBottomLeftRadius:0 }}>
                      <span style={{ fontSize:15, flexShrink:0 }}>{r.i}</span>
                      <div style={{ fontSize:12, color: S.muted, lineHeight:1.55 }} dangerouslySetInnerHTML={{__html:r.txt}} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── HISTORIAL ── */}
        {tab === "historial" && (
          <div>
            <h2 style={{ fontSize:20, fontWeight:500, color: S.text, marginBottom:20 }}>Historial 📅</h2>
            {histDays.length === 0 ? (
              <div style={{ textAlign:"center", padding:"60px 20px", color: S.muted }}>
                <div style={{ fontSize:32, marginBottom:10 }}>📭</div>
                Registra comidas para ver tu historial
              </div>
            ) : histDays.map((day, di) => {
              const dayMeals = history[day];
              const tot = dayMeals.reduce((a,m)=>a+m.totals.calories,0);
              const prot = dayMeals.reduce((a,m)=>a+m.totals.protein,0);
              const carbs = dayMeals.reduce((a,m)=>a+m.totals.carbs,0);
              const fat = dayMeals.reduce((a,m)=>a+m.totals.fat,0);
              const lbl = new Date(day+"T12:00:00").toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"short"});
              return (
                <div key={day} style={{ background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r, padding:20, marginBottom:12 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                    <span style={{ fontSize:13, fontWeight:500, color: S.text }}>{lbl.charAt(0).toUpperCase()+lbl.slice(1)}</span>
                    <span style={{ fontSize:12, fontWeight:500, color:"var(--color-text-warning)", background:"var(--color-background-warning)", padding:"3px 10px", borderRadius:99 }}>{tot.toLocaleString("es-ES")} kcal</span>
                  </div>
                  {dayMeals.map((m,i) => (
                    <div key={i} style={{ display:"flex", alignItems:"center", gap:10, padding:"7px 0", borderBottom:`0.5px solid ${S.bdr}` }}>
                      <div style={{ width:34, height:34, borderRadius: S.rmd, background: S.card2, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, flexShrink:0 }}>{MEAL_EMOJIS[m.type]||"🍽️"}</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13, fontWeight:500, color: S.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{m.foods.map(f=>f.name).join(", ")}</div>
                        <div style={{ fontSize:11, color: S.muted }}>{m.type} · P:{m.totals.protein}g C:{m.totals.carbs}g G:{m.totals.fat}g</div>
                      </div>
                      <div style={{ fontSize:13, fontWeight:500, color:"var(--color-text-warning)", flexShrink:0 }}>{m.totals.calories} kcal</div>
                    </div>
                  ))}
                  <div style={{ marginTop:10, display:"flex", gap:12, flexWrap:"wrap" }}>
                    {[{l:"Proteína",v:prot,c:"var(--color-text-info)"},{l:"Hidratos",v:carbs,c:"#B8860B"},{l:"Grasas",v:fat,c:"var(--color-text-danger)"}].map(s=>(
                      <span key={s.l} style={{ fontSize:11, color: S.muted }}>{s.l}: <strong style={{color:s.c}}>{s.v}g</strong></span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── PLAN ── */}
        {tab === "plan" && (
          <div>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20, flexWrap:"wrap", gap:12 }}>
              <div>
                <h2 style={{ fontSize:20, fontWeight:500, color: S.text }}>Plan de comidas 📋</h2>
                <span style={{ fontSize:11, fontWeight:500, background:`${acc}18`, color: acc, padding:"3px 10px", borderRadius:99, display:"inline-block", marginTop:5 }}>{gc.icon} {gc.label}</span>
              </div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(230px,1fr))", gap:14 }}>
              {plan.meals.map((m, i) => (
                <div key={i} style={{ background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r, padding:18 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:9, marginBottom:12 }}>
                    <div style={{ width:34, height:34, borderRadius: S.rmd, background:`${acc}18`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:17 }}>{m.i}</div>
                    <div>
                      <div style={{ fontSize:13, fontWeight:500, color: S.text }}>{m.n}</div>
                      <div style={{ fontSize:11, color: S.muted }}>~{m.cal} kcal</div>
                    </div>
                  </div>
                  {m.items.map((item, j) => (
                    <div key={j} style={{ display:"flex", alignItems:"center", gap:7, padding:"5px 0", borderBottom: j < m.items.length-1 ? `0.5px solid ${S.bdr}` : "none", fontSize:12, color: S.muted }}>
                      <div style={{ width:5, height:5, borderRadius:"50%", background: acc, flexShrink:0 }} />
                      {item}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── PERFIL ── */}
        {tab === "perfil" && (
          <div>
            <h2 style={{ fontSize:20, fontWeight:500, color: S.text, marginBottom:20 }}>Mi perfil 👤</h2>
            <div style={{ display:"grid", gap:14, maxWidth:520 }}>
              <div style={{ background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r, padding:20 }}>
                <div style={{ fontSize:14, fontWeight:500, color: S.text, marginBottom:16 }}>👤 {user.name}</div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                  {[
                    {l:"Edad", v:user.age+" años"}, {l:"Sexo", v:user.gender==="M"?"Hombre":user.gender==="F"?"Mujer":"—"},
                    {l:"Altura", v:user.height+" cm"}, {l:"Peso actual", v:user.weight+" kg"},
                    {l:"Peso objetivo", v:user.targetWeight+" kg"}, {l:"Objetivo", v:gc.icon+" "+gc.label},
                  ].map(s=>(
                    <div key={s.l} style={{ background: S.card2, border:`0.5px solid ${S.bdr}`, borderRadius: S.rmd, padding:14, textAlign:"center" }}>
                      <div style={{ fontSize:20, fontWeight:500, color: acc }}>{s.v}</div>
                      <div style={{ fontSize:11, color: S.muted, marginTop:3 }}>{s.l}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ background: S.card, border:`0.5px solid ${S.bdr}`, borderRadius: S.r, padding:20 }}>
                <div style={{ fontSize:14, fontWeight:500, color: S.text, marginBottom:16 }}>Calorías calculadas</div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                  {[
                    {l:"BMR basal", v:macros.bmr+" kcal"}, {l:"TDEE total", v:macros.tdee+" kcal"},
                    {l:"Objetivo diario", v:macros.calories+" kcal"}, {l:"Proteína", v:macros.protein+"g"},
                    {l:"Hidratos", v:macros.carbs+"g"}, {l:"Grasas", v:macros.fat+"g"},
                  ].map(s=>(
                    <div key={s.l} style={{ background: S.card2, border:`0.5px solid ${S.bdr}`, borderRadius: S.rmd, padding:14, textAlign:"center" }}>
                      <div style={{ fontSize:18, fontWeight:500, color: acc }}>{s.v}</div>
                      <div style={{ fontSize:11, color: S.muted, marginTop:3 }}>{s.l}</div>
                    </div>
                  ))}
                </div>
              </div>
              <button onClick={onReset} style={{ padding:"11px", background:"transparent", border:`0.5px solid var(--color-border-danger)`, borderRadius: S.rmd, color:"var(--color-text-danger)", fontSize:13, cursor:"pointer" }}>
                ⚠️ Borrar todos los datos y reiniciar
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Mobile bottom nav */}
      <div style={{ display:"none" }} className="mobile-nav">
        {NAV.map(n => (
          <button key={n.k} onClick={()=>setTab(n.k)} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:3, fontSize:10, color: tab===n.k ? acc : S.muted, background:"none", border:"none", cursor:"pointer", padding:"8px 0", fontFamily:"inherit" }}>
            <span style={{ fontSize:19 }}>{n.k==="hoy"?"⚡":n.k==="historial"?"📅":n.k==="plan"?"📋":"👤"}</span>
            {n.label}
          </button>
        ))}
      </div>

      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:none; } }
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 700px) {
          .mobile-nav { display: flex !important; position: fixed; bottom: 0; left: 0; right: 0; background: var(--color-background-primary); border-top: 0.5px solid var(--color-border-tertiary); padding: 6px 0 10px; z-index: 200; justify-content: space-around; }
        }
      `}</style>
    </div>
  );
}

// ─── ROOT ──────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen]   = useState("loading");
  const [user, setUser]       = useState(null);
  const [macros, setMacros]   = useState(null);
  const [meals, setMeals]     = useState([]);
  const [history, setHistory] = useState({});
  const [toast, showToast]    = useToast();

  useEffect(() => {
    const saved = LS.load();
    if (saved) {
      setUser(saved.user); setMacros(saved.macros);
      setMeals(saved.meals); setHistory(saved.history);
      setScreen("dashboard");
    } else {
      setScreen("onboarding");
    }
  }, []);

  const handleOnboardingDone = (u) => {
    const m = calcMacros(u);
    setUser(u); setMacros(m); setMeals([]); setHistory({});
    LS.save(u, m, [], {});
    setScreen("dashboard");
  };

  const handleMealAdded = (meal) => {
    const now = new Date();
    const today = now.toISOString().slice(0,10);
    const entry = {
      ...meal,
      id: Date.now(),
      time: now.toLocaleTimeString("es-ES", { hour:"2-digit", minute:"2-digit" }),
      date: today,
    };
    const newMeals = [...meals, entry];
    const newHistory = { ...history, [today]: [...(history[today]||[]), entry] };
    setMeals(newMeals);
    setHistory(newHistory);
    LS.save(user, macros, newMeals, newHistory);
  };

  const handleReset = () => {
    if (!window.confirm("¿Borrar todos los datos? Esta acción no se puede deshacer.")) return;
    LS.clear();
    setUser(null); setMacros(null); setMeals([]); setHistory({});
    setScreen("onboarding");
  };

  if (screen === "loading") return <div style={{ display:"flex", alignItems:"center", justifyContent:"center", minHeight:"100vh", color: S.muted, fontSize:14 }}>Cargando…</div>;

  return (
    <>
      {screen === "onboarding" && <Onboarding onDone={handleOnboardingDone} />}
      {screen === "dashboard"  && <Dashboard user={user} macros={macros} meals={meals} history={history} onMealAdded={handleMealAdded} onReset={handleReset} showToast={showToast} />}
      <Toast {...toast} />
    </>
  );
}