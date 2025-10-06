import React from 'react';
// framer-motion not required for this simple layout

// ...existing code removed; we'll inline step rendering below

const Drone: React.FC = () => {
  const steps = [
    { title: 'Fly the Drone', desc: 'Fly a simple rectangular grid path at roughly 25–35 m altitude, camera pointing straight down (−90°).' },
    { title: 'Upload the Video', desc: 'Upload the recorded aerial video through this page. The backend extracts frames automatically.' },
    { title: 'Segmentation', desc: 'Each frame goes through a hybrid machine learning + OpenCV pipeline to identify lawn regions in the imagery.' },
    { title: 'Polygon Generation', desc: 'Segmented masks are aggregated, contours extracted, and the lawn boundary simplified into a clean polygon.' },
    { title: 'GeoJSON Conversion', desc: 'The polygon is converted into GeoJSON format and stored in the database.' },
    { title: 'Optimization', desc: 'The GeoJSON is fed into Sprinklify’s optimizer to auto-place sprinklers and generate an efficient watering schedule.' },
  ];

  return (
    <div className="min-h-screen w-full p-8  text-white">
      <div className="max-w-6xl mx-auto bg-black/40 border border-blue-900/30 rounded-2xl p-10 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-6">
          <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shadow-lg">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10.5h2l1-3h2l1 3h8" />
            </svg>
          </div>
          <div>
            <h1 className="text-3xl font-bold">🚁 Drone Mapping</h1>
            <p className="text-gray-300 mt-2 max-w-2xl">Upload aerial footage from your drone and let Sprinklify automatically detect your lawn boundary, convert it into GeoJSON, and generate an optimized sprinkler layout — no manual tracing required.</p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="col-span-2">
            <div className="bg-black/30 border border-blue-800/20 rounded-xl p-6">
              <h3 className="text-xl font-semibold">How it works</h3>
              <p className="text-gray-300 mt-3">Our drone mapping feature uses a combination of machine learning and computer vision to detect lawn regions from aerial footage. By simply flying your drone in a rectangular path above your lawn with the camera pointing straight down, you can generate a precise digital boundary of your lawn that can be instantly used for sprinkler optimization.</p>

              <div className="mt-6 space-y-6">
                {steps.map((s, i) => (
                  <div key={s.title} className="flex items-start gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-700 to-purple-600 flex items-center justify-center text-white font-bold shadow">{i+1}</div>
                    </div>
                    <div className="flex-1">
                      <h4 className="text-lg font-semibold">{s.title}</h4>
                      <p className="text-gray-300 mt-1">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          </div>

          <div className="col-span-1">
            <div className="bg-gradient-to-br from-black/20 to-black/30 border border-blue-800/20 rounded-xl p-6">
              <h4 className="text-lg font-semibold text-white">Workflow</h4>
              <div className="mt-4 flex flex-col items-start gap-6">
                {steps.map((s, i) => (
                  <div key={i} className="w-full">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-white/6 flex items-center justify-center text-white font-semibold">{i+1}</div>
                      <div className="flex-1">
                        <div className="text-sm text-gray-200 font-medium">{s.title}</div>
                        <div className="text-xs text-gray-400">{s.desc}</div>
                      </div>
                    </div>
                    <div className="h-6 flex items-center">
                      {i < steps.length-1 && <div className="ml-6 h-[2px] w-full bg-gradient-to-r from-transparent to-blue-600/40" />}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6">
                <button className="w-full px-4 py-3 bg-gradient-to-r from-emerald-500 to-teal-400 text-black rounded-lg font-semibold hover:scale-105 transform transition">Upload Drone Video</button>
              </div>
            </div>

            <div className="mt-6 p-4 rounded-xl bg-black/20 border border-blue-800/10 text-gray-300 text-sm">
              <strong>Tip:</strong> Fly a simple rectangular grid at steady altitude. Keep camera stable and point straight down for best segmentation accuracy.
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Drone;
