import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import Navbar from '../components/layout/Navbar';
import { useToast } from '../components/ui/Toast';
import Button from '../components/ui/Button';

interface Test {
  id: number;
  name: string;
  price: number;
  category?: string;
  active?: boolean;
}

interface Staff {
  id: number;
  name: string;
}

const CollectionForm: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [tests, setTests] = useState<Test[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [selectedTests, setSelectedTests] = useState<number[]>([]);

  const [form, setForm] = useState({
    customer_name: '',
    customer_mobile: '',
    customer_email: '',
    collector_id: '',
    sample_type: 'Blood',
    collection_date: new Date().toISOString().split('T')[0],
    collection_time: new Date().toTimeString().slice(0, 5),
    address: '',
    notes: '',
  });

  const [photo, setPhoto] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    Promise.all([
      api.get('/tests'),
      api.get('/staff/all'),
    ])
      .then(([testsRes, staffRes]) => {
        setTests(testsRes.data.data?.filter((t: Test) => t.active) || []);
        setStaff(staffRes.data.data || []);
      })
      .catch(() => showToast('Failed to load data', 'error'));
  }, []);

  const toggleTest = (id: number) => {
    setSelectedTests((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedTestObjects = tests.filter((t) => selectedTests.includes(t.id));
  const totalAmount = selectedTestObjects.reduce((sum, t) => sum + Number(t.price || 0), 0);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 100);
    } catch {
      showToast('Camera access denied. Use photo upload instead.', 'error');
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (e: any) => {
        const f = e.target.files?.[0];
        if (f) {
          setPhotoFile(f);
          setPhoto(URL.createObjectURL(f));
        }
      };
      input.click();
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
    setPhoto(dataUrl);
    setPhotoFile(blob);
    stopCamera();
  };

  const retakePhoto = () => {
    setPhoto(null);
    setPhotoFile(null);
    startCamera();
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
      setPhoto(URL.createObjectURL(f));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTests.length === 0) {
      showToast('Please select at least one test', 'error');
      return;
    }
    if (!form.customer_name || !form.customer_mobile) {
      showToast('Customer name and mobile are required', 'error');
      return;
    }
    if (!photoFile) {
      showToast('Collection photo is required', 'error');
      return;
    }

    try {
      setSubmitting(true);

      // Upload photo first
      const photoFormData = new FormData();
      photoFormData.append('photo', photoFile);
      const photoRes = await api.post('/upload', photoFormData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const photoUrl = photoRes.data.data?.url || photoRes.data.data?.photoUrl || '';

      // Create collection
      const payload = {
        customer_name: form.customer_name,
        customer_mobile: form.customer_mobile,
        customer_email: form.customer_email,
        collector_id: Number(form.collector_id) || null,
        sample_type: form.sample_type,
        collection_date: form.collection_date,
        collection_time: form.collection_time,
        address: form.address,
        notes: form.notes,
        photo_url: photoUrl,
        tests: selectedTests,
      };

      const res = await api.post('/collections', payload);
      showToast('Sample collection submitted successfully!');
      navigate('/collections');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Submission failed', 'error');
    } finally {
      setSubmitting(false);
      stopCamera();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">New Sample Collection</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Customer Details */}
          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Customer Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input className="input-field" value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number *</label>
                <input className="input-field" value={form.customer_mobile} maxLength={10}
                  onChange={(e) => setForm({ ...form, customer_mobile: e.target.value.replace(/\D/g, '') })} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input type="email" className="input-field" value={form.customer_email}
                  onChange={(e) => setForm({ ...form, customer_email: e.target.value })} />
              </div>
            </div>
          </div>

          {/* Test Selection */}
          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Select Tests *</h2>
            {tests.length === 0 ? (
              <p className="text-sm text-gray-400">No active tests available.</p>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {tests.map((test) => (
                  <label key={test.id}
                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedTests.includes(test.id)
                        ? 'border-primary-300 bg-primary-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}>
                    <div className="flex items-center gap-3">
                      <input type="checkbox" checked={selectedTests.includes(test.id)}
                        onChange={() => toggleTest(test.id)}
                        className="w-4 h-4 rounded border-gray-300 text-primary-600" />
                      <div>
                        <p className="text-sm font-medium text-gray-800">{test.name}</p>
                        {test.category && <p className="text-xs text-gray-400">{test.category}</p>}
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-primary-700">₹{test.price}</span>
                  </label>
                ))}
              </div>
            )}
            {selectedTestObjects.length > 0 && (
              <div className="mt-4 pt-4 border-t flex justify-between items-center">
                <span className="text-sm text-gray-500">{selectedTestObjects.length} test(s) selected</span>
                <span className="text-lg font-bold text-primary-700">Total: ₹{totalAmount}</span>
              </div>
            )}
          </div>

          {/* Collection Details */}
          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Collection Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sample Collector</label>
                <select className="input-field" value={form.collector_id}
                  onChange={(e) => setForm({ ...form, collector_id: e.target.value })}>
                  <option value="">— Select Collector —</option>
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sample Type</label>
                <select className="input-field" value={form.sample_type}
                  onChange={(e) => setForm({ ...form, sample_type: e.target.value })}>
                  <option>Blood</option>
                  <option>Urine</option>
                  <option>Semen</option>
                  <option>Sputum</option>
                  <option>Tissue</option>
                  <option>Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Collection Date</label>
                <input type="date" className="input-field" value={form.collection_date}
                  onChange={(e) => setForm({ ...form, collection_date: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Collection Time</label>
                <input type="time" className="input-field" value={form.collection_time}
                  onChange={(e) => setForm({ ...form, collection_time: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Collection Address</label>
                <input className="input-field" placeholder="Street, City, Pincode" value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea className="input-field" rows={2} value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
          </div>

          {/* Photo Capture */}
          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Collection Photo *</h2>
            <p className="text-xs text-gray-400 mb-4">Capture a photo as proof of sample collection.</p>

            {cameraOpen ? (
              <div className="space-y-3">
                <video ref={videoRef} className="w-full rounded-lg bg-black" playsInline autoPlay muted />
                <div className="flex gap-3">
                  <Button type="button" variant="primary" onClick={capturePhoto}>Capture</Button>
                  <Button type="button" variant="outline" onClick={stopCamera}>Cancel</Button>
                </div>
              </div>
            ) : photo ? (
              <div className="space-y-3">
                <img src={photo} alt="Collection" className="rounded-lg max-h-64 object-contain" />
                <div className="flex gap-3">
                  <Button type="button" variant="secondary" onClick={retakePhoto}>Retake</Button>
                  <Button type="button" variant="outline" onClick={() => { setPhoto(null); setPhotoFile(null); }}>Remove</Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-3 flex-wrap">
                <Button type="button" variant="primary" onClick={startCamera}>
                  📷 Open Camera
                </Button>
                <label className="cursor-pointer">
                  <span className="inline-flex items-center justify-center px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50">
                    📁 Upload Photo
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                </label>
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="flex items-center gap-4">
            <Button type="submit" loading={submitting} size="lg">
              Submit Collection
            </Button>
            <span className="text-sm text-gray-400">Total Amount: <strong className="text-gray-700">₹{totalAmount}</strong></span>
          </div>
        </form>
      </div>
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

export default CollectionForm;
