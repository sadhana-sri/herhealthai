import { useState, useEffect, useRef } from "react";
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

/* ═══════════════════════════════════════════════════════════
   HERHEALTH AI – Full Interactive Preview
   Aesthetic: Refined medical feminine — blush, deep plum,
   warm cream, Playfair Display headings, DM Sans body
   ═══════════════════════════════════════════════════════════ */

const GOOGLE_FONT = `@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,400&family=DM+Sans:wght@300;400;500;600&display=swap');`;

const css = `
  ${GOOGLE_FONT}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --plum50: #faf5ff; --plum100: #f3e8ff; --plum200: #e9d5ff;
    --plum300: #d8b4fe; --plum400: #c084fc; --plum500: #a855f7;
    --plum600: #9333ea; --plum700: #7e22ce;
    --rose400: #fb7185; --rose500: #f43f5e; --rose600: #e11d48;
    --cream: #fefaf7; --warm: #fffbf8;
    --dark: #1e0a2e; --mid: #4b1d6f; --light: #7c5898; --muted:0;
    --font-d: ' #a78bcPlayfair Display', Georgia, serif;
    --font-b: 'DM Sans', system-ui, sans-serif;
    --r-sm: 12px; --r-md: 20px; --r-lg: 32px;
    --shadow: 0 8px 40px rgba(168,85,247,.12);
    --shadow-h: 0 16px 56px rgba(168,85,247,.22);
  }
  body { font-family: var(--font-b); background: var(--cream); color: var(--dark); -webkit-font-smoothing: antialiased; }
  @keyframes fadeUp { from { opacity:0; transform:translateY(24px); } to { opacity:1; transform:translateY(0); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:.6; } }
  .fade-up { animation: fadeUp .6s ease-out forwards; }
  .fade-up-d1 { animation: fadeUp .6s .1s ease-out both; }
  .fade-up-d2 { animation: fadeUp .6s .2s ease-out both; }
  .fade-up-d3 { animation: fadeUp .6s .3s ease-out both; }
  .fade-up-d4 { animation: fadeUp .6s .4s ease-out both; }
`;

// ─── helpers ─────────────────────────────────────────────
const riskColor = r => r === "High" ? "#f43f5e" : r === "Moderate" ? "#f59e0b" : "#10b981";
const riskBg    = r => r === "High" ? "#fff1f2" : r === "Moderate" ? "#fffbeb" : "#ecfdf5";
const riskBorder= r => r === "High" ? "#fecdd3" : r === "Moderate" ? "#fde68a" : "#a7f3d0";

function calcBMI(h, w) {
  if (!h || !w) return null;
  return (parseFloat(w) / Math.pow(parseFloat(h) / 100, 2)).toFixed(1);
}
function bmiCat(b) {
  if (!b) return "";
  if (b < 18.5) return "Underweight"; if (b < 25) return "Normal";
  if (b < 30) return "Overweight"; return "Obese";
}

// ─── mock prediction ─────────────────────────────────────
function mockPredict(d) {
  const score = (d.cycle_length > 35 ? 2 : 0) + (d.acne ? 1 : 0) +
    (d.missed_periods > 1 ? 2 : 0) + (d.bmi > 27 ? 1 : 0) +
    (d.weight_gain ? 1 : 0) + (d.irregular_bleeding ? 1 : 0);
  const pcos = score >= 5 ? "High" : score >= 3 ? "Moderate" : "Low";
  const prob = Math.min(score * 13 + 10, 88);
  const ut = (d.irregular_bleeding && d.missed_periods > 1) ? "Moderate" : d.family_cancer_history ? "Moderate" : "Low";
  const bc = d.family_cancer_history ? "Moderate" : d.age > 40 ? "Moderate" : "Low";
  const overall = [pcos, ut, bc].includes("High") ? "High" : [pcos, ut, bc].includes("Moderate") ? "Moderate" : "Low";

  const suggestions = [];
  if (score >= 3) suggestions.push({ cat: "PCOS Management", icon: "🩺", tips: ["Consult a gynecologist for evaluation", "Low-glycemic diet helps regulate insulin", "150 min/week moderate exercise is beneficial", "Track your cycle with a period app"] });
  if (ut !== "Low") suggestions.push({ cat: "Uterine Health", icon: "💜", tips: ["Schedule a pelvic ultrasound", "Log irregular bleeding episodes", "Discuss hormonal balance with your doctor", "Annual gynecological exams recommended"] });
  if (bc !== "Low" || d.family_cancer_history) suggestions.push({ cat: "Breast Health", icon: "🎀", tips: ["Regular mammograms as recommended", "Monthly self breast examinations", "Discuss genetic counseling if applicable", "Maintain healthy weight to reduce risk"] });
  suggestions.push({ cat: "General Wellness", icon: "🌸", tips: [d.sleep_hours < 7 ? "Improve sleep — aim 7–9 hrs nightly" : "Great sleep habits! Keep it up", d.exercise_freq < 3 ? "Increase to at least 3x exercise/week" : "Keep up your active lifestyle!", "Mindfulness or yoga for stress reduction", "Stay hydrated with a nutrient-rich diet"] });

  return { pcos_risk: pcos, pcos_probability: prob, uterine_risk: ut, breast_cancer_risk: bc, overall, suggestions,
    narrative: `You are ${d.age} years old with a BMI of ${d.bmi} (${bmiCat(d.bmi)} range). Overall risk: ${overall}. PCOS probability ${prob}%, uterine risk ${ut}, breast cancer indicator ${bc}.` };
}

// ═══════════════════════════════════════════════════════════
export default function HerHealthAI() {
  const [view, setView] = useState("landing"); // landing | form | loading | results
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    age: "", height: "", weight: "", cycle_length: "", missed_periods: "",
    irregular_bleeding: 0, acne: 0, weight_gain: 0, fatigue: 0,
    exercise_freq: "", sleep_hours: "", family_cancer_history: 0,
  });
  const [results, setResults] = useState(null);
  const [err, setErr] = useState("");
  const bmi = calcBMI(form.height, form.weight);

  const set = (k, v) => { setForm(p => ({ ...p, [k]: v })); setErr(""); };

  const validate = () => {
    if (step === 0 && (!form.age || !form.height || !form.weight)) return setErr("Please fill in age, height, and weight."), false;
    if (step === 1 && (!form.cycle_length || form.missed_periods === "")) return setErr("Please fill in cycle information."), false;
    if (step === 2 && (!form.exercise_freq || !form.sleep_hours)) return setErr("Please fill in exercise and sleep hours."), false;
    return true;
  };

  const submit = () => {
    if (!validate()) return;
    setView("loading");
    setTimeout(() => {
      const payload = { ...form, bmi: parseFloat(bmi)||22, age: +form.age, missed_periods: +form.missed_periods, cycle_length: +form.cycle_length, exercise_freq: +form.exercise_freq, sleep_hours: +form.sleep_hours };
      setResults(mockPredict(payload));
      setView("results");
    }, 2200);
  };

  const restart = () => { setView("landing"); setStep(0); setForm({ age:"",height:"",weight:"",cycle_length:"",missed_periods:"",irregular_bleeding:0,acne:0,weight_gain:0,fatigue:0,exercise_freq:"",sleep_hours:"",family_cancer_history:0 }); setResults(null); };

  return (
    <>
      <style>{css}</style>
      <div style={{ minHeight:"100vh", background:"linear-gradient(145deg,#fdf4ff 0%,#fff1f5 45%,#f5f0ff 100%)", fontFamily:"var(--font-b)" }}>
        {view === "landing"  && <Landing onStart={() => setView("form")} />}
        {view === "form"     && <Form step={step} setStep={setStep} form={form} set={set} bmi={bmi} err={err} setErr={setErr} validate={validate} onSubmit={submit} />}
        {view === "loading"  && <Loading />}
        {view === "results"  && <Results results={results} form={form} onRestart={restart} />}
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════
// LANDING
// ═══════════════════════════════════════════════════════════
function Landing({ onStart }) {
  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", padding:"40px 24px", position:"relative", overflow:"hidden" }}>
      {/* bg blobs */}
      <div style={{ position:"absolute", width:560, height:560, borderRadius:"50%", background:"radial-gradient(circle,rgba(192,132,252,.18),transparent 70%)", top:-120, right:-120, pointerEvents:"none" }} />
      <div style={{ position:"absolute", width:360, height:360, borderRadius:"50%", background:"radial-gradient(circle,rgba(251,113,133,.13),transparent 70%)", bottom:-80, left:-80, pointerEvents:"none" }} />

      <div className="fade-up" style={{ maxWidth:660, textAlign:"center", position:"relative", zIndex:1 }}>
        {/* Badge */}
        <div className="fade-up" style={{ display:"inline-flex", alignItems:"center", gap:8, background:"white", border:"1.5px solid var(--plum200)", color:"var(--plum600)", fontSize:13, fontWeight:500, padding:"6px 18px", borderRadius:100, marginBottom:28, boxShadow:"0 4px 24px rgba(168,85,247,.1)" }}>
          <span>🌸</span> AI-Powered Women's Health Intelligence
        </div>

        {/* Headline */}
        <div className="fade-up-d1">
          <h1 style={{ fontFamily:"var(--font-d)", fontSize:"clamp(2.6rem,5vw,4rem)", fontWeight:700, lineHeight:1.12, color:"var(--dark)", marginBottom:20 }}>
            HerHealth{" "}
            <em style={{ fontStyle:"italic", background:"linear-gradient(135deg,var(--plum500),var(--rose500))", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>AI</em>
            <br />
            <span style={{ fontFamily:"var(--font-d)", fontSize:"clamp(1.6rem,3vw,2.2rem)", fontWeight:400, fontStyle:"italic", color:"var(--light)" }}>
              Hormonal Health Risk Analyzer
            </span>
          </h1>
        </div>

        <p className="fade-up-d2" style={{ fontSize:"1.1rem", color:"var(--light)", maxWidth:500, margin:"0 auto 40px", lineHeight:1.75, fontWeight:300 }}>
          Advanced AI analysis of your hormonal patterns to estimate early risk indicators for PCOS, uterine conditions, and breast cancer.
        </p>

        <div className="fade-up-d3">
          <button onClick={onStart} style={{ display:"inline-flex", alignItems:"center", gap:10, background:"linear-gradient(135deg,var(--plum500),var(--rose500))", color:"white", border:"none", padding:"17px 40px", fontSize:"1rem", fontWeight:600, fontFamily:"var(--font-b)", borderRadius:100, cursor:"pointer", boxShadow:"0 8px 32px rgba(168,85,247,.38)", transition:"all .3s ease" }}
            onMouseEnter={e => e.target.style.transform="translateY(-2px)"}
            onMouseLeave={e => e.target.style.transform="translateY(0)"}>
            🔬 Start Health Assessment
          </button>
        </div>

        <div className="fade-up-d4" style={{ display:"flex", gap:16, marginTop:44, flexWrap:"wrap", justifyContent:"center" }}>
          {[["⚡","3-min assessment"],["🔒","Private & secure"],["🤖","AI-powered"],["📊","Visual report"]].map(([icon,label]) => (
            <div key={label} style={{ display:"flex", alignItems:"center", gap:8, background:"white", padding:"9px 18px", borderRadius:100, fontSize:13, fontWeight:500, color:"var(--mid)", boxShadow:"0 4px 20px rgba(168,85,247,.09)", border:"1px solid var(--plum100)" }}>
              <span>{icon}</span>{label}
            </div>
          ))}
        </div>

        <p style={{ marginTop:28, fontSize:12, color:"var(--muted)", maxWidth:420, marginInline:"auto" }}>
          For informational screening only. Not a medical diagnosis. Always consult a licensed healthcare professional.
        </p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// FORM
// ═══════════════════════════════════════════════════════════
const STEPS = ["Personal Info", "Cycle & Symptoms", "Lifestyle & History"];

function Form({ step, setStep, form, set, bmi, err, setErr, validate, onSubmit }) {
  const next = () => { if (validate()) { setErr(""); setStep(s => s+1); } };
  const back = () => { setStep(s => s-1); setErr(""); };

  const pct = ((step+1)/3)*100;

  const inp = (style={}) => ({ width:"100%", padding:"12px 16px", border:"1.5px solid var(--plum200)", borderRadius:12, fontFamily:"var(--font-b)", fontSize:"0.95rem", color:"var(--dark)", background:"var(--warm)", outline:"none", transition:"border .2s", ...style });

  const Toggle = ({ field, labels=["No","Yes"] }) => (
    <div style={{ display:"flex", gap:8 }}>
      {labels.map((l,i) => (
        <button key={l} onClick={() => set(field, i)}
          style={{ flex:1, padding:"11px", border:`1.5px solid ${form[field]===i?"var(--plum500)":"var(--plum200)"}`, borderRadius:12, background:form[field]===i?"var(--plum50)":"white", color:form[field]===i?"var(--plum700)":"var(--light)", fontSize:13, fontWeight:form[field]===i?600:400, cursor:"pointer", fontFamily:"var(--font-b)", transition:"all .2s" }}>
          {l}
        </button>
      ))}
    </div>
  );

  return (
    <div className="fade-up" style={{ minHeight:"100vh", padding:"40px 24px", display:"flex", flexDirection:"column", alignItems:"center" }}>
      <div style={{ textAlign:"center", marginBottom:36, maxWidth:540 }}>
        <h2 style={{ fontFamily:"var(--font-d)", fontSize:"2rem", color:"var(--dark)", marginBottom:6 }}>Health Assessment</h2>
        <p style={{ color:"var(--light)", fontSize:"0.9rem" }}>Answer honestly for the most accurate risk analysis</p>
      </div>

      {/* Progress */}
      <div style={{ width:"100%", maxWidth:540, marginBottom:28 }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}>
          {STEPS.map((l,i) => <span key={l} style={{ fontSize:12, fontWeight:500, color:i===step?"var(--plum600)":"var(--muted)" }}>{l}</span>)}
        </div>
        <div style={{ width:"100%", height:6, background:"var(--plum100)", borderRadius:100, overflow:"hidden" }}>
          <div style={{ height:"100%", width:`${pct}%`, background:"linear-gradient(90deg,var(--plum400),var(--rose400))", borderRadius:100, transition:"width .4s ease" }} />
        </div>
      </div>

      {/* Card */}
      <div style={{ background:"white", borderRadius:28, padding:"36px 32px", width:"100%", maxWidth:540, boxShadow:"var(--shadow)", border:"1px solid var(--plum100)" }}>

        {step === 0 && <>
          <h3 style={{ fontFamily:"var(--font-d)", fontSize:"1.35rem", color:"var(--dark)", marginBottom:4 }}>About You</h3>
          <p style={{ fontSize:"0.85rem", color:"var(--muted)", marginBottom:24 }}>Basic measurements for health baseline</p>
          <Grid>
            <Field label="Age (years)"><input style={inp()} type="number" placeholder="25" min="13" max="80" value={form.age} onChange={e => set("age", e.target.value)} /></Field>
            <Field label="Height (cm)"><input style={inp()} type="number" placeholder="165" value={form.height} onChange={e => set("height", e.target.value)} /></Field>
            <Field label="Weight (kg)"><input style={inp()} type="number" placeholder="60" value={form.weight} onChange={e => set("weight", e.target.value)} /></Field>
            <Field label="BMI (auto-calculated)">
              <div style={{ background:"linear-gradient(135deg,var(--plum50),#fff1f5)", border:"1.5px solid var(--plum200)", borderRadius:12, padding:"12px 16px", textAlign:"center", minHeight:46 }}>
                {bmi ? <>
                  <div style={{ fontSize:"1.5rem", fontWeight:700, background:"linear-gradient(135deg,var(--plum500),var(--rose500))", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>{bmi}</div>
                  <div style={{ fontSize:11, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".08em", fontWeight:500 }}>{bmiCat(parseFloat(bmi))}</div>
                </> : <div style={{ fontSize:12, color:"var(--muted)", lineHeight:"22px", paddingTop:4 }}>Enter height & weight</div>}
              </div>
            </Field>
          </Grid>
        </>}

        {step === 1 && <>
          <h3 style={{ fontFamily:"var(--font-d)", fontSize:"1.35rem", color:"var(--dark)", marginBottom:4 }}>Cycle & Symptoms</h3>
          <p style={{ fontSize:"0.85rem", color:"var(--muted)", marginBottom:24 }}>Hormonal patterns and physical symptoms</p>
          <Grid>
            <Field label="Avg. Cycle Length (days)"><input style={inp()} type="number" placeholder="28" min="15" max="90" value={form.cycle_length} onChange={e => set("cycle_length", e.target.value)} /></Field>
            <Field label="Missed Periods (last 6 mo.)"><input style={inp()} type="number" placeholder="0" min="0" max="6" value={form.missed_periods} onChange={e => set("missed_periods", e.target.value)} /></Field>
            <Field label="Irregular Bleeding?"><Toggle field="irregular_bleeding" /></Field>
            <Field label="Acne Issues?"><Toggle field="acne" /></Field>
            <Field label="Unexplained Weight Gain?"><Toggle field="weight_gain" /></Field>
            <Field label="Chronic Fatigue?"><Toggle field="fatigue" /></Field>
          </Grid>
        </>}

        {step === 2 && <>
          <h3 style={{ fontFamily:"var(--font-d)", fontSize:"1.35rem", color:"var(--dark)", marginBottom:4 }}>Lifestyle & History</h3>
          <p style={{ fontSize:"0.85rem", color:"var(--muted)", marginBottom:24 }}>Environmental and genetic risk factors</p>
          <Grid>
            <Field label="Exercise (days/week)"><input style={inp()} type="number" placeholder="3" min="0" max="7" value={form.exercise_freq} onChange={e => set("exercise_freq", e.target.value)} /></Field>
            <Field label="Sleep (hours/night)"><input style={inp()} type="number" placeholder="7" min="3" max="12" value={form.sleep_hours} onChange={e => set("sleep_hours", e.target.value)} /></Field>
            <Field label="Family History of Cancer?" full><Toggle field="family_cancer_history" /></Field>
          </Grid>
        </>}

        {err && <p style={{ color:"var(--rose600)", fontSize:13, fontWeight:500, marginTop:10 }}>⚠️ {err}</p>}

        <div style={{ display:"flex", gap:12, marginTop:26 }}>
          {step > 0 && <button onClick={back} style={{ flex:1, padding:"14px", border:"1.5px solid var(--plum200)", borderRadius:100, background:"white", color:"var(--mid)", fontSize:"0.95rem", fontWeight:600, cursor:"pointer", fontFamily:"var(--font-b)" }}>← Back</button>}
          {step < 2
            ? <button onClick={next} style={{ flex:2, padding:"14px", background:"linear-gradient(135deg,var(--plum500),var(--rose500))", border:"none", borderRadius:100, color:"white", fontSize:"0.95rem", fontWeight:600, cursor:"pointer", fontFamily:"var(--font-b)", boxShadow:"0 4px 20px rgba(168,85,247,.3)" }}>Next Step →</button>
            : <button onClick={onSubmit} style={{ flex:2, padding:"14px", background:"linear-gradient(135deg,var(--plum500),var(--rose500))", border:"none", borderRadius:100, color:"white", fontSize:"0.95rem", fontWeight:600, cursor:"pointer", fontFamily:"var(--font-b)", boxShadow:"0 4px 20px rgba(168,85,247,.3)" }}>🔬 Analyze My Health</button>
          }
        </div>
      </div>
    </div>
  );
}

const Grid = ({ children }) => <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>{children}</div>;
const Field = ({ label, children, full }) => (
  <div style={{ gridColumn: full ? "1 / -1" : "auto", display:"flex", flexDirection:"column", gap:5 }}>
    <label style={{ fontSize:12, fontWeight:600, color:"var(--mid)", letterSpacing:".01em" }}>{label}</label>
    {children}
  </div>
);

// ═══════════════════════════════════════════════════════════
// LOADING
// ═══════════════════════════════════════════════════════════
function Loading() {
  const [msg, setMsg] = useState(0);
  const msgs = ["Analyzing hormonal patterns…", "Running PCOS risk model…", "Evaluating lifestyle factors…", "Generating health report…"];
  useEffect(() => { const t = setInterval(() => setMsg(m => (m+1)%msgs.length), 550); return () => clearInterval(t); }, []);
  return (
    <div className="fade-up" style={{ minHeight:"100vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:20 }}>
      <div style={{ position:"relative", width:72, height:72 }}>
        <div style={{ position:"absolute", inset:0, borderRadius:"50%", border:"3px solid var(--plum100)" }} />
        <div style={{ position:"absolute", inset:0, borderRadius:"50%", border:"3px solid transparent", borderTopColor:"var(--plum500)", animation:"spin .9s linear infinite" }} />
        <div style={{ position:"absolute", inset:10, borderRadius:"50%", background:"linear-gradient(135deg,var(--plum100),#fff1f5)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:22 }}>🌸</div>
      </div>
      <h3 style={{ fontFamily:"var(--font-d)", fontSize:"1.5rem", color:"var(--dark)" }}>Analyzing Your Health</h3>
      <p style={{ color:"var(--muted)", fontSize:14, animation:"pulse 1.2s ease-in-out infinite" }}>{msgs[msg]}</p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// RESULTS
// ═══════════════════════════════════════════════════════════
function Results({ results, form, onRestart }) {
  const { pcos_risk, pcos_probability, uterine_risk, breast_cancer_risk, overall, suggestions, narrative } = results;

  // Radar data
  const cl = parseFloat(form.cycle_length)||28;
  const radarData = [
    { axis:"Cycle", score: Math.max(0, 10-Math.abs(cl-28)*.5) },
    { axis:"Regularity", score: Math.max(0, 10-(+form.missed_periods||0)*2) },
    { axis:"Bleeding", score: form.irregular_bleeding ? 3 : 9 },
    { axis:"Sleep", score: Math.min(10, ((+form.sleep_hours||7)/9)*10) },
    { axis:"Exercise", score: Math.min(10, ((+form.exercise_freq||3)/7)*10) },
    { axis:"Symptoms", score: Math.max(0, 10-(form.acne*2)-(form.fatigue*2)-(form.weight_gain*2)) },
  ];

  const barData = [
    { name:"Acne", val: form.acne?8:1 },
    { name:"Fatigue", val: form.fatigue?8:1 },
    { name:"Wt. Gain", val: form.weight_gain?8:1 },
    { name:"Bleeding", val: form.irregular_bleeding?9:1 },
    { name:"Missed", val: Math.min(10,(+form.missed_periods||0)*2.5+.5) },
  ];

  const pieData = [
    { name:"PCOS", val: pcos_risk==="High"?3:pcos_risk==="Moderate"?2:1, color:"#a855f7" },
    { name:"Uterine", val: uterine_risk==="High"?3:uterine_risk==="Moderate"?2:1, color:"#f43f5e" },
    { name:"Breast", val: breast_cancer_risk==="High"?3:breast_cancer_risk==="Moderate"?2:1, color:"#c084fc" },
  ];

  const Card = ({ icon, label, risk, sub }) => (
    <div style={{ background:"white", borderRadius:20, padding:"26px 20px", boxShadow:"var(--shadow)", border:"1px solid var(--plum100)", textAlign:"center", transition:"transform .2s,box-shadow .2s", cursor:"default" }}
      onMouseEnter={e => { e.currentTarget.style.transform="translateY(-3px)"; e.currentTarget.style.boxShadow="var(--shadow-h)"; }}
      onMouseLeave={e => { e.currentTarget.style.transform="translateY(0)"; e.currentTarget.style.boxShadow="var(--shadow)"; }}>
      <div style={{ fontSize:"2.2rem", marginBottom:10 }}>{icon}</div>
      <div style={{ fontSize:11, fontWeight:600, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".1em", marginBottom:6 }}>{label}</div>
      <div style={{ fontFamily:"var(--font-d)", fontSize:"1.7rem", fontWeight:700, color:riskColor(risk), marginBottom:8 }}>{risk}</div>
      <div style={{ display:"inline-block", padding:"3px 14px", borderRadius:100, fontSize:12, fontWeight:600, background:riskBg(risk), color:riskColor(risk), border:`1px solid ${riskBorder(risk)}` }}>{risk} Risk</div>
      {sub && <p style={{ fontSize:11, color:"var(--muted)", marginTop:8 }}>{sub}</p>}
    </div>
  );

  return (
    <div className="fade-up" style={{ maxWidth:1080, margin:"0 auto", padding:"44px 24px 80px" }}>
      {/* Header */}
      <div style={{ textAlign:"center", marginBottom:44 }}>
        <h2 style={{ fontFamily:"var(--font-d)", fontSize:"clamp(1.8rem,3.5vw,2.6rem)", color:"var(--dark)", marginBottom:6 }}>Your Health Risk Report 🌸</h2>
        <p style={{ color:"var(--light)", fontSize:"0.95rem" }}>Based on your responses — consult a doctor for personalized medical advice</p>
      </div>

      {/* Risk Cards */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:18, marginBottom:28 }}>
        <Card icon="🔬" label="PCOS Risk" risk={pcos_risk} sub={`~${pcos_probability}% probability`} />
        <Card icon="💜" label="Uterine Health Risk" risk={uterine_risk} sub="Based on cycle patterns" />
        <Card icon="🎀" label="Breast Cancer Risk" risk={breast_cancer_risk} sub="Lifestyle & history factors" />
      </div>

      {/* Overall Banner */}
      <div style={{ background:`linear-gradient(135deg,${overall==="High"?"#9333ea,#f43f5e":overall==="Moderate"?"#9333ea,#f59e0b":"#7e22ce,#a855f7"})`, borderRadius:20, padding:"26px 32px", color:"white", marginBottom:28, display:"flex", alignItems:"center", gap:20 }}>
        <div style={{ fontSize:"2.8rem", flexShrink:0 }}>📋</div>
        <div>
          <h3 style={{ fontFamily:"var(--font-d)", fontSize:"1.3rem", marginBottom:6 }}>Overall Risk: {overall}</h3>
          <p style={{ fontSize:"0.9rem", opacity:.9, lineHeight:1.65 }}>{narrative}</p>
        </div>
      </div>

      {/* Charts */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, marginBottom:28 }}>
        <ChartCard title="🌀 Cycle Stability Profile">
          <ResponsiveContainer width="100%" height={220}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="rgba(168,85,247,.12)" />
              <PolarAngleAxis dataKey="axis" tick={{ fontSize:11, fill:"#7c5898", fontFamily:"DM Sans,sans-serif" }} />
              <Radar dataKey="score" stroke="#a855f7" fill="#a855f7" fillOpacity={0.18} strokeWidth={2} dot={{ fill:"#a855f7", r:4 }} />
            </RadarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="📊 Hormonal Symptom Indicators">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={barData} barSize={32}>
              <XAxis dataKey="name" tick={{ fontSize:11, fill:"#7c5898", fontFamily:"DM Sans,sans-serif" }} axisLine={false} tickLine={false} />
              <YAxis hide domain={[0,10]} />
              <Tooltip formatter={(v) => [v > 5 ? "Present" : "Absent","Symptom"]} contentStyle={{ fontFamily:"DM Sans,sans-serif", fontSize:12, borderRadius:8 }} />
              <Bar dataKey="val" radius={[6,6,0,0]}>
                {barData.map((d,i) => <Cell key={i} fill={d.val > 5 ? "#f43f5e" : "#c084fc"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="🎯 Risk Distribution Overview" full>
          <div style={{ maxWidth:300, margin:"0 auto" }}>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="val" cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={3}>
                  {pieData.map((d,i) => <Cell key={i} fill={d.color} stroke="white" strokeWidth={2} />)}
                </Pie>
                <Legend formatter={(v) => <span style={{ fontSize:12, color:"#4b1d6f", fontFamily:"DM Sans,sans-serif" }}>{v}</span>} />
                <Tooltip formatter={(v) => [["Low","Moderate","High"][v-1],"Risk Level"]} contentStyle={{ fontFamily:"DM Sans,sans-serif", fontSize:12, borderRadius:8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && <>
        <h3 style={{ fontFamily:"var(--font-d)", fontSize:"1.5rem", color:"var(--dark)", marginBottom:18 }}>💡 Personalized Recommendations</h3>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:18, marginBottom:28 }}>
          {suggestions.map((s,i) => (
            <div key={i} style={{ background:"white", borderRadius:20, padding:"22px", boxShadow:"var(--shadow)", border:"1px solid var(--plum100)" }}>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
                <span style={{ fontSize:"1.4rem" }}>{s.icon}</span>
                <h4 style={{ fontSize:"0.95rem", fontWeight:600, color:"var(--mid)" }}>{s.cat}</h4>
              </div>
              <ul style={{ listStyle:"none", display:"flex", flexDirection:"column", gap:7 }}>
                {s.tips.map((t,j) => (
                  <li key={j} style={{ fontSize:"0.85rem", color:"var(--light)", paddingLeft:16, position:"relative", lineHeight:1.5 }}>
                    <span style={{ position:"absolute", left:0, color:"var(--plum400)", fontSize:11, top:3 }}>→</span>{t}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </>}

      {/* Disclaimer */}
      <div style={{ background:"#fffbeb", border:"1.5px solid #fde68a", borderRadius:12, padding:"14px 18px", marginBottom:24, fontSize:13, color:"#92400e", display:"flex", gap:10, alignItems:"flex-start" }}>
        <span style={{ flexShrink:0 }}>⚠️</span>
        <div><strong>Medical Disclaimer:</strong> This tool provides risk indicators only and is NOT a substitute for professional medical advice, diagnosis, or treatment. Always consult a qualified healthcare provider for medical concerns.</div>
      </div>

      <button onClick={onRestart} style={{ display:"inline-flex", alignItems:"center", gap:8, background:"white", border:"2px solid var(--plum300)", color:"var(--plum600)", padding:"13px 30px", borderRadius:100, fontSize:"0.95rem", fontWeight:600, cursor:"pointer", fontFamily:"var(--font-b)", transition:"all .2s" }}
        onMouseEnter={e => e.currentTarget.style.background="var(--plum50)"}
        onMouseLeave={e => e.currentTarget.style.background="white"}>
        ← Start New Assessment
      </button>
    </div>
  );
}

const ChartCard = ({ title, children, full }) => (
  <div style={{ background:"white", borderRadius:20, padding:"24px", boxShadow:"var(--shadow)", border:"1px solid var(--plum100)", gridColumn: full ? "1/-1" : "auto" }}>
    <h3 style={{ fontFamily:"var(--font-d)", fontSize:"1.05rem", color:"var(--dark)", marginBottom:16 }}>{title}</h3>
    {children}
  </div>
);
