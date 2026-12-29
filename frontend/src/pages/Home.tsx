import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import Navbar from '../components/layout/Navbar';

interface Test {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  active: boolean | number;
}

const Home: React.FC = () => {
  const [tests, setTests] = useState<Test[]>([]);
  const [staff, setStaff] = useState<{ id: number; name: string }[]>([]);
  const [properties, setProperties] = useState<{ id: number; name: string; address: string }[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  // Collection form state
  const [colForm, setColForm] = useState({
    customer_name: '',
    customer_mobile: '',
    collector_id: '',
    property_id: '',
    sample_type: 'Blood',
    collection_date: new Date().toISOString().split('T')[0],
    collection_time: new Date().toTimeString().slice(0, 5),
    address: '',
    notes: '',
  });
  const [selectedTests, setSelectedTests] = useState<number[]>([]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    Promise.all([api.get('/tests'), api.get('/staff/all'), api.get('/properties', { params: { active: 'true' } })])
      .then(([testsRes, staffRes, propRes]) => {
        setTests((testsRes.data.data || []).filter((t: Test) => t.active === 1 || t.active === true));
        setStaff(staffRes.data.data || []);
        setProperties(propRes.data.data || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const categories = [...new Set(tests.map((t) => t.category).filter(Boolean))];
  const filtered = tests.filter((t) => {
    const m = t.name.toLowerCase().includes(search.toLowerCase()) || t.description.toLowerCase().includes(search.toLowerCase());
    return m && (!category || t.category === category);
  });

  const toggleTest = (id: number) =>
    setSelectedTests((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  const totalAmount = tests.filter((t) => selectedTests.includes(t.id)).reduce((s, t) => s + Number(t.price), 0);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => { if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play(); } }, 100);
    } catch {
      setErrorMsg('Camera access denied. Use photo upload instead.');
      document.getElementById('photoUpload')?.click();
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !streamRef.current) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    ctx.drawImage(videoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const blob = dataUrlToBlob(dataUrl);
    setPhotoFile(blob);
    setPhotoPreview(dataUrl);
    stopCamera();
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setPhotoFile(f);
      setPhotoPreview(URL.createObjectURL(f));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!colForm.customer_name.trim()) {
      setErrorMsg('Customer name is required');
      return;
    }
    if (selectedTests.length === 0) {
      setErrorMsg('Please select at least one test');
      return;
    }
    if (!photoFile) {
      setErrorMsg('Collection photo is required');
      return;
    }

    try {
      setSubmitting(true);

      // 1. Upload photo
      const formData = new FormData();
      formData.append('photo', photoFile);
      const upRes = await api.post('/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      const photoUrl = upRes.data.data?.url || '';

      // 2. Create collection
      await api.post('/collections', {
        customer_name: colForm.customer_name,
        customer_mobile: colForm.customer_mobile,
        collector_id: colForm.collector_id ? Number(colForm.collector_id) : null,
        property_id: colForm.property_id ? Number(colForm.property_id) : null,
        sample_type: colForm.sample_type,
        collection_date: colForm.collection_date,
        collection_time: colForm.collection_time,
        address: colForm.address,
        notes: colForm.notes,
        photo_url: photoUrl,
        tests: selectedTests,
      });

      setSuccessMsg(`Collection submitted! Total: ₹${totalAmount}. Admin will review it.`);
      // Reset form
      setColForm({ ...colForm, customer_name: '', customer_mobile: '', address: '', notes: '' });
      setSelectedTests([]);
      setPhotoFile(null);
      setPhotoPreview(null);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
      stopCamera();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-600 via-primary-700 to-secondary-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid lg:grid-cols-2 gap-10 items-center">
            <div>
              <h1 className="text-3xl lg:text-5xl font-bold leading-tight mb-4">
                Reliable Diagnostics,<br />
                <span className="text-secondary-300">Made Easy.</span>
              </h1>
              <p className="text-lg text-primary-100 mb-6 max-w-lg">
                Collect samples at home. Track payments. View reports — all in one place.
              </p>
              <a href="#collection-form" className="inline-block bg-white text-primary-700 px-6 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-colors">
                Start Collection ↓
              </a>
            </div>
            <div className="hidden lg:flex justify-center">
              <div className="bg-white/10 rounded-2xl p-6 backdrop-blur-sm border border-white/20">
                <div className="grid grid-cols-2 gap-5">
                  {[
                    { label: '50+', value: 'Tests' },
                    { label: '1K+', value: 'Samples' },
                    { label: '24h', value: 'Collection' },
                    { label: '99%', value: 'Accuracy' },
                  ].map((s) => (
                    <div key={s.label} className="text-center">
                      <p className="text-3xl font-bold">{s.label}</p>
                      <p className="text-sm text-primary-200 mt-1">{s.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== SAMPLE COLLECTION FORM ===== */}
      <section id="collection-form" className="max-w-4xl mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Sample Collection</h2>
          <p className="text-gray-500 mt-1">Fill in the details, select tests, capture a photo — submit. No login needed.</p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-6">
          {/* Customer Details */}
          <div>
            <h3 className="font-semibold text-gray-800 mb-3">1. Customer Details</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input className="input-field" placeholder="e.g. Rahul Sharma"
                  value={colForm.customer_name}
                  onChange={(e) => setColForm({ ...colForm, customer_name: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
                <input className="input-field" placeholder="10-digit mobile" maxLength={10}
                  value={colForm.customer_mobile}
                  onChange={(e) => setColForm({ ...colForm, customer_mobile: e.target.value.replace(/\D/g, '') })} />
              </div>
            </div>
          </div>

          {/* Test Selection */}
          <div>
            <h3 className="font-semibold text-gray-800 mb-3">2. Select Tests *</h3>
            {tests.length === 0 ? (
              <p className="text-sm text-gray-400">Loading tests...</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-2">
                {tests.map((test) => (
                  <label key={test.id}
                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedTests.includes(test.id) ? 'border-primary-300 bg-primary-50' : 'border-gray-200 hover:border-gray-300'
                    }`}>
                    <div className="flex items-center gap-3">
                      <input type="checkbox" checked={selectedTests.includes(test.id)}
                        onChange={() => toggleTest(test.id)}
                        className="w-4 h-4 rounded border-gray-300 text-primary-600" />
                      <span className="text-sm font-medium text-gray-800">{test.name}</span>
                    </div>
                    <span className="text-sm font-semibold text-primary-700">₹{test.price}</span>
                  </label>
                ))}
              </div>
            )}
            {selectedTests.length > 0 && (
              <div className="mt-3 pt-3 border-t flex justify-between">
                <span className="text-sm text-gray-500">{selectedTests.length} test(s) selected</span>
                <span className="text-lg font-bold text-primary-700">Total: ₹{totalAmount}</span>
              </div>
            )}
          </div>

          {/* Collection Details */}
          <div>
            <h3 className="font-semibold text-gray-800 mb-3">3. Collection Details</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Collector</label>
                <select className="input-field" value={colForm.collector_id}
                  onChange={(e) => setColForm({ ...colForm, collector_id: e.target.value })}>
                  <option value="">— Select —</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sample Type</label>
                <select className="input-field" value={colForm.sample_type}
                  onChange={(e) => setColForm({ ...colForm, sample_type: e.target.value })}>
                  <option>Blood</option><option>Urine</option><option>Semen</option>
                  <option>Sputum</option><option>Tissue</option><option>Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Collection Place *</label>
                <select className="input-field" value={colForm.property_id}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const prop = properties.find((p) => String(p.id) === pid);
                    setColForm({
                      ...colForm,
                      property_id: pid,
                      address: prop ? `${prop.name}${prop.address ? ', ' + prop.address : ''}` : '',
                    });
                  }}>
                  <option value="">— Select Place —</option>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.name}{p.address ? ` (${p.address})` : ''}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                <input type="date" className="input-field" value={colForm.collection_date}
                  onChange={(e) => setColForm({ ...colForm, collection_date: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Time</label>
                <input type="time" className="input-field" value={colForm.collection_time}
                  onChange={(e) => setColForm({ ...colForm, collection_time: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Collection Address / Place *</label>
                <input className="input-field" placeholder="e.g. Flat 302, Green Park, New Delhi"
                  value={colForm.address} onChange={(e) => setColForm({ ...colForm, address: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <input className="input-field" placeholder="Any additional notes..."
                  value={colForm.notes} onChange={(e) => setColForm({ ...colForm, notes: e.target.value })} />
              </div>
            </div>
          </div>

          {/* Photo */}
          <div>
            <h3 className="font-semibold text-gray-800 mb-3">4. Collection Photo *</h3>
            <p className="text-xs text-gray-400 mb-3">Take a photo as proof of sample collection.</p>

            {cameraOpen ? (
              <div className="space-y-3">
                <video ref={videoRef} className="w-full rounded-lg bg-black max-h-64" playsInline autoPlay muted />
                <div className="flex gap-3">
                  <button type="button" onClick={capturePhoto}
                    className="bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-700">
                    📷 Capture
                  </button>
                  <button type="button" onClick={stopCamera}
                    className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium">
                    Cancel
                  </button>
                </div>
              </div>
            ) : photoPreview ? (
              <div className="space-y-3">
                <img src={photoPreview} alt="Preview" className="rounded-lg max-h-48 object-contain border" />
                <div className="flex gap-3">
                  <button type="button" onClick={() => { setPhotoFile(null); setPhotoPreview(null); startCamera(); }}
                    className="bg-secondary-600 text-white px-4 py-2 rounded-lg text-sm font-medium">
                    Retake
                  </button>
                  <button type="button" onClick={() => { setPhotoFile(null); setPhotoPreview(null); }}
                    className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium">
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-3 flex-wrap">
                <button type="button" onClick={startCamera}
                  className="bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-700">
                  📷 Open Camera
                </button>
                <label className="cursor-pointer">
                  <span className="inline-flex items-center justify-center px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50">
                    📁 Upload Photo
                  </span>
                  <input ref={undefined} type="file" accept="image/*" id="photoUpload" className="hidden" onChange={handlePhotoUpload} />
                </label>
              </div>
            )}
          </div>

          {/* Messages */}
          {errorMsg && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{errorMsg}</div>}
          {successMsg && (
            <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
              ✓ {successMsg}
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center justify-between pt-2 border-t">
            <div>
              <p className="text-sm text-gray-500">Total Amount:</p>
              <p className="text-2xl font-bold text-primary-700">₹{totalAmount}</p>
            </div>
            <button type="submit" disabled={submitting}
              className="bg-primary-600 text-white px-8 py-3 rounded-lg font-semibold text-lg hover:bg-primary-700 disabled:opacity-50 transition-colors">
              {submitting ? 'Submitting...' : 'Submit Collection'}
            </button>
          </div>
        </form>
      </section>

      {/* Available Tests */}
      <section id="tests" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Available Tests</h2>
          <p className="text-gray-500 mt-1">Browse our diagnostic tests</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <input type="text" placeholder="Search tests..." value={search}
            onChange={(e) => setSearch(e.target.value)} className="flex-1 input-field" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field sm:w-48">
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-gray-400">No tests found.</div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((test) => (
              <div key={test.id} className="card hover:shadow-md transition-shadow p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900 text-sm">{test.name}</h3>
                    {test.category && (
                      <span className="inline-block mt-1 text-xs bg-secondary-50 text-secondary-700 px-2 py-0.5 rounded-full">{test.category}</span>
                    )}
                  </div>
                  <p className="text-primary-700 font-bold">₹{test.price}</p>
                </div>
                <p className="text-xs text-gray-500 mt-2 line-clamp-2">{test.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="bg-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-bold text-center text-gray-900 mb-8">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { step: '1', title: 'Select Tests', desc: 'Choose from available diagnostic tests. Prices auto-calculate.' },
              { step: '2', title: 'Capture Photo', desc: 'Take a photo as proof of sample collection at home.' },
              { step: '3', title: 'Admin Reviews', desc: 'Admin sees all collections with payments, status, and details.' },
            ].map((s) => (
              <div key={s.step} className="text-center">
                <div className="w-12 h-12 bg-primary-600 text-white rounded-full flex items-center justify-center text-lg font-bold mx-auto mb-3">{s.step}</div>
                <h3 className="font-semibold text-gray-900 mb-1">{s.title}</h3>
                <p className="text-sm text-gray-500">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-300 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-3 gap-6">
          <div>
            <h3 className="text-white font-bold text-lg mb-2">EasyLab</h3>
            <p className="text-sm">Professional diagnostic and sample collection.</p>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-2">Contact</h4>
            <p className="text-sm">📞 +91 98765 43210</p>
            <p className="text-sm">✉️ support@easylab.com</p>
            <p className="text-sm">Mon-Sat: 7AM - 8PM</p>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-2">Quick Links</h4>
            <div className="space-y-1 text-sm">
              <Link to="/" className="block hover:text-white">Home</Link>
              <Link to="/login" className="block hover:text-white">Admin Login</Link>
            </div>
          </div>
        </div>
        <p className="text-center text-xs text-gray-500 mt-6">&copy; {new Date().getFullYear()} EasyLab</p>
      </footer>
    </div>
  );
};

function dataUrlToBlob(dataUrl: string): File {
  const [meta, b64] = dataUrl.split(',');
  const mime = meta.match(/:(.*?);/)?.[1] || 'image/jpeg';
  const arr = atob(b64);
  const buf = new Uint8Array(arr.length);
  for (let i = 0; i < arr.length; i++) buf[i] = arr.charCodeAt(i);
  return new File([buf], `collection-${Date.now()}.jpg`, { type: mime });
}

export default Home;
