import React, { useState, useRef, useEffect } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { QRCodeCanvas } from 'qrcode.react';
import { Scan, ArrowRight, Download, Upload, Zap, Copy, Repeat, DollarSign, CheckCircle, Smartphone } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast, { Toaster } from 'react-hot-toast';
import Confetti from 'react-confetti';
import { convertQris } from './utils/qris';
import axios from 'axios';
import './App.css';

const API_Base = 'http://localhost:7000';

function App() {
  const [file, setFile] = useState(null);
  const [originalUrl, setOriginalUrl] = useState('');
  const [amount, setAmount] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [generatedQris, setGeneratedQris] = useState(null);
  const [txId, setTxId] = useState(null);
  const [paymentStatus, setPaymentStatus] = useState('pending');
  const [qrisMethod, setQrisMethod] = useState('12'); // '12' (Dynamic), '11' (Static), 'original'
  const fileInputRef = useRef(null);
  const [windowSize, setWindowSize] = useState({ width: window.innerWidth, height: window.innerHeight });

  // Polling logic
  useEffect(() => {
    let interval;
    if (txId && paymentStatus === 'pending') {
      interval = setInterval(async () => {
        try {
          const res = await axios.get(`${API_Base}/api/transaction/${txId}`);
          if (res.data && res.data.status === 'paid') {
            setPaymentStatus('paid');
            toast.success('PAYMENT RECEIVED!', { duration: 5000, icon: '💰' });
            clearInterval(interval);
          }
        } catch (err) {
          console.error("Polling error", err);
        }
      }, 2000); // Check every 2 seconds
    }
    return () => clearInterval(interval);
  }, [txId, paymentStatus]);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setOriginalUrl('');
      setGeneratedQris(null);
      analyzeQr(selectedFile);
    }
  };

  const analyzeQr = async (imageFile) => {
    setIsAnalyzing(true);
    const html5QrCode = new Html5Qrcode("reader");
    try {
      const result = await html5QrCode.scanFile(imageFile, true);
      setOriginalUrl(result);
      toast.success("QRIS detected!", { icon: '🔍' });
    } catch (err) {
      console.error(err);
      toast.error("No valid QR code found.");
      setFile(null);
    } finally {
      setIsAnalyzing(false);
      html5QrCode.clear();
    }
  };

  const handleGenerate = async () => {
    if (!originalUrl) return;
    if (!amount) {
      toast.error("Please enter an amount.");
      return;
    }

    try {
      // 1. Generate QR String client-side
      const newString = convertQris(originalUrl, amount, qrisMethod);
      setGeneratedQris(newString);

      // 2. Register Transaction in Backend
      const res = await axios.post(`${API_Base}/api/create-transaction`, {
        amount: parseInt(amount)
      });
      setTxId(res.data.id);
      setPaymentStatus('pending');

      toast.success("QRIS Generated. Waiting for payment...");
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate QRIS.");
    }
  };

  const formatRupiah = (val) => {
    return val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const handleAmountChange = (e) => {
    const val = e.target.value.replace(/[^0-9]/g, '');
    setAmount(val);
  };

  const downloadQr = () => {
    const canvas = document.getElementById('new-qr-canvas');
    if (canvas) {
      const pngUrl = canvas.toDataURL("image/png");
      const downloadLink = document.createElement("a");
      downloadLink.href = pngUrl;
      downloadLink.download = `qris-rp-${amount}.png`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      toast.success("QRIS downloaded!");
    }
  };

  const resetAll = () => {
    setFile(null);
    setOriginalUrl('');
    setGeneratedQris(null);
    setAmount('');
    setTxId(null);
    setPaymentStatus('pending');
  };

  // Simulation Tool
  const simulatePayment = async () => {
    if (!amount) return;
    try {
      await axios.post(`${API_Base}/api/callback`, {
        message: `Simulated notification: You received Rp ${amount} from Customer`,
        amount: parseInt(amount)
      });
      toast("Simulated Notification Sent!", { icon: '📲' });
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Unknown error";
      toast.error(`Simulation failed: ${msg}`);
    }
  };

  return (
    <div className="container">
      <Toaster position="top-center" toastOptions={{
        style: { background: '#333', color: '#fff', border: '1px solid #444' }
      }} />
      {paymentStatus === 'paid' && <Confetti width={windowSize.width} height={windowSize.height} recycle={false} numberOfPieces={500} />}

      <div id="reader" style={{ display: 'none' }}></div>

      <header className="header">
        <motion.div initial={{ y: -50 }} animate={{ y: 0 }} className="logo">
          <Zap className="icon-zap" size={40} />
          <span>QRIS<span className="highlight">Max</span></span>
        </motion.div>
        <p className="subtitle">Instant Nominal Injector & Payment Detector</p>
      </header>

      <main className="main-content">
        {/* Step 1: Upload */}
        <motion.section className={`card step-card`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="card-header">
            <div className="step-badge">1</div>
            <h2>Upload Static QRIS</h2>
          </div>

          <div className="upload-wrapper" onClick={() => fileInputRef.current.click()}>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" hidden />
            {file ? (
              <div className="preview-container">
                <img src={URL.createObjectURL(file)} alt="Preview" className="qr-preview" />
              </div>
            ) : (
              <div className="placeholder">
                <Upload size={32} />
                <p>Upload QRIS Image</p>
              </div>
            )}
          </div>
        </motion.section>

        {/* Step 2: Input Amount */}
        <motion.section className={`card step-card`} animate={{ opacity: originalUrl ? 1 : 0.5 }}>
          <div className="card-header">
            <div className="step-badge">2</div>
            <h2>Set Nominal (Rp)</h2>
          </div>

          <div className="input-area" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', justifyContent: 'center', height: '100%' }}>
            <div className="amount-input-wrapper">
              <span className="currency-prefix">Rp</span>
              <input
                type="text"
                value={formatRupiah(amount)}
                onChange={handleAmountChange}
                placeholder="0"
                disabled={!originalUrl || paymentStatus === 'paid'}
                className="amount-input"
              />
              <div style={{ position: 'absolute', right: '15px', top: '50%', transform: 'translateY(-50%)', color: '#666' }}>IDR</div>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label style={{ color: '#aaa', display: 'block', marginBottom: '8px', fontSize: '0.9rem' }}>Compatibility Mode</label>
              <select
                value={qrisMethod}
                onChange={(e) => setQrisMethod(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '12px',
                  color: 'white',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="12">Standard Dynamic (Rec. Tag 12)</option>
                <option value="11">Force Static (Tag 11)</option>
                <option value="original">Keep Original</option>
              </select>
              <p style={{ fontSize: '0.75rem', color: '#666', marginTop: '5px' }}>
                *Coba ganti mode ini jika pembayaran ditolak (TH59).
              </p>
            </div>

            <motion.button
              className="btn-primary"
              disabled={!originalUrl || !amount || paymentStatus === 'paid'}
              onClick={handleGenerate}
            >
              {paymentStatus === 'paid' ? "Already Paid" : "Generate & Listen"}
              {!paymentStatus === 'paid' && <ArrowRight size={18} style={{ marginLeft: 8 }} />}
            </motion.button>
          </div>
        </motion.section>

        {/* Step 3: Result & Monitor */}
        <AnimatePresence>
          {generatedQris && (
            <motion.section
              className={`card step-card result-card ${paymentStatus === 'paid' ? 'paid-glow' : ''}`}
              initial={{ x: 50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
            >
              <div className="card-header">
                <div className="step-badge">3</div>
                <h2>{paymentStatus === 'paid' ? "Payment Success!" : "Waiting Payment..."}</h2>
              </div>

              <div className="result-content">
                {paymentStatus === 'paid' ? (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="success-badge"
                  >
                    <CheckCircle size={80} color="#10b981" />
                    <h3>PAID Rp {formatRupiah(amount)}</h3>
                  </motion.div>
                ) : (
                  <div className="qr-frame">
                    <QRCodeCanvas
                      id="new-qr-canvas"
                      value={generatedQris}
                      size={200}
                      bgColor={"#ffffff"}
                      fgColor={"#000000"}
                      level={"H"}
                      includeMargin={true}
                    />
                    <div className="scanning-line"></div>
                  </div>
                )}

                {paymentStatus !== 'paid' && (
                  <div className="btn-row">
                    <button className="btn-secondary" onClick={downloadQr}>
                      <Download size={18} /> Save Image
                    </button>
                  </div>
                )}

                <button className="btn-text" onClick={resetAll} style={{ marginTop: '1rem' }}>
                  <Repeat size={14} /> Reset
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Developer Simulation Panel */}
      <div className="dev-panel">
        <div className="dev-header">
          <Smartphone size={16} />
          <span>Simulate Notification (Dev)</span>
        </div>
        <p style={{ fontSize: '0.8rem', color: '#aaa', margin: '5px 0' }}>
          Click to pretend your phone just received a notification:
        </p>
        <button className="btn-sim" onClick={simulatePayment} disabled={!generatedQris || paymentStatus === 'paid'}>
          Trigger "Amount Received" Hook
        </button>
      </div>

      <div className="background-orb orb-1"></div>
      <div className="background-orb orb-2"></div>
    </div>
  );
}

export default App;
