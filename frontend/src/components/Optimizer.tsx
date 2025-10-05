import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaUpload, FaImage, FaFileAlt, FaArrowDown, FaCheck, FaSpinner } from 'react-icons/fa';
import backend from '../api/backend';

const Optimizer: React.FC = () => {
  const [selectedOption, setSelectedOption] = useState<'image' | 'text' | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [geojson, setGeojson] = useState<unknown | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const sessionRef = useRef<string | null>(null);
  const [plan, setPlan] = useState<unknown | null>(null);
  const [planSuccess, setPlanSuccess] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    // When the user selects a file we only store it locally.
    // The actual conversion to GeoJSON happens when the user clicks "Convert to GeoJSON".
    const file = event.target.files?.[0];
    if (!file) return;
    // reset previous outputs
    setGeojson(null);
    setPlan(null);
    setPlanSuccess(false);
    setPlanError(null);
    setUploadError(null);
    setUploadSuccess(false);
    setSelectedFile(file);
  };

  const handleConvertToGeojson = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(false);

    try {
      const sessionId = sessionRef.current || backend.makeSessionId();
      sessionRef.current = sessionId;

      const res = await backend.uploadImageFile(selectedFile, sessionId);
      if (res?.success && res.geojson) {
        setGeojson(res.geojson);
        setUploadSuccess(true);
      } else {
        console.error('Unexpected upload response', res);
        setUploadError('Conversion succeeded but no geojson returned');
      }
    } catch (err: unknown) {
      console.error('GeoJSON conversion failed', err);
      setUploadError(getErrorMessage(err));
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreatePlan = async () => {
    if (!geojson) return;
    setIsProcessing(true);
    setPlanSuccess(false);
    setPlanError(null);

    try {
      const sessionId = sessionRef.current || backend.makeSessionId();
      // Ensure the loading UI is visible for at least 3 seconds to reflect a major operation
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const req = backend.requestOptimizedPlan(sessionId, geojson, {});
      const [res] = await Promise.all([req, sleep(3000)]);
      if (res?.success && res.plan) {
        setPlan(res.plan);
        setPlanSuccess(true);
      } else {
        setPlanError(res?.message || 'Optimizer did not return a plan');
      }
    } catch (err: unknown) {
      setPlanError(getErrorMessage(err));
    } finally {
      setIsProcessing(false);
    }
  };

  function getErrorMessage(err: unknown) {
    if (!err) return 'Unknown error';
    if (err instanceof Error) return err.message;
    if (typeof err === 'string') return err;
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }

  const handleTextSubmit = async () => {
    const userText = textInput.trim();
    if (!userText) return;

    // append user's message and clear input
    setMessages((m) => [...m, { role: 'user', text: userText }]);
    setTextInput('');
    setIsProcessing(true);
    setUploadError(null);

    try {
      const sessionId = sessionRef.current || backend.makeSessionId();
      sessionRef.current = sessionId;

      const res = await backend.postChatMessage(sessionId, userText);
      // res shape: { assistantMessage, done, geojson }
      const assistantText = res?.assistantMessage || '';
      setMessages((m) => [...m, { role: 'assistant', text: assistantText }]);

      if (res && res.done && res.geojson) {
        // chat finished and geojson produced
        setGeojson(res.geojson);
        setUploadSuccess(true);
      }
    } catch (err: unknown) {
      const errMsg = getErrorMessage(err);
      setMessages((m) => [...m, { role: 'assistant', text: `Error: ${errMsg}` }]);
      setUploadError(errMsg);
    } finally {
      setIsProcessing(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.3
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 50 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8
      }
    }
  };

  const slideDownVariants = {
    hidden: { 
      opacity: 0, 
      height: 0,
      y: -20
    },
    visible: { 
      opacity: 1, 
      height: "auto",
      y: 0,
      transition: {
        duration: 0.6
      }
    },
    exit: {
      opacity: 0,
      height: 0,
      y: -20,
      transition: {
        duration: 0.4
      }
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-transparent">
      {/* Background */}
      <div className="absolute inset-0 bg-transparent">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-900/20 via-transparent to-transparent" />
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center px-4 py-20">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={containerVariants}
          className="max-w-4xl mx-auto w-full"
        >
          {/* Header */}
          <motion.div variants={itemVariants} className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-blue-400 via-purple-500 to-blue-600 bg-clip-text text-transparent">
              Optimize Your Lawn
            </h1>
            <p className="text-xl text-gray-300 max-w-2xl mx-auto">
              Choose how you'd like to provide information about your lawn for AI-powered optimization
            </p>
          </motion.div>

          {/* Option Buttons */}
          <motion.div 
            variants={itemVariants}
            className="grid md:grid-cols-2 gap-8 mb-12"
          >
            {/* Upload Image Button */}
            <motion.button
              onClick={() => setSelectedOption(selectedOption === 'image' ? null : 'image')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className={`p-8 rounded-2xl border-2 transition-all duration-300 ${
                selectedOption === 'image'
                  ? 'border-blue-400 bg-blue-500/10 shadow-lg shadow-blue-500/20'
                  : 'border-blue-500/30 bg-white/5 hover:border-blue-400/50 hover:bg-white/10'
              }`}
            >
              <FaImage className="text-5xl text-blue-400 mx-auto mb-4" />
              <h3 className="text-2xl font-semibold text-white mb-3">Upload Image</h3>
              <p className="text-gray-300 leading-relaxed">
                Take or upload a photo of your lawn for visual analysis and personalized recommendations
              </p>
            </motion.button>

            {/* Describe Text Button */}
            <motion.button
              onClick={() => setSelectedOption(selectedOption === 'text' ? null : 'text')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className={`p-8 rounded-2xl border-2 transition-all duration-300 ${
                selectedOption === 'text'
                  ? 'border-purple-400 bg-purple-500/10 shadow-lg shadow-purple-500/20'
                  : 'border-purple-500/30 bg-white/5 hover:border-purple-400/50 hover:bg-white/10'
              }`}
            >
              <FaFileAlt className="text-5xl text-purple-400 mx-auto mb-4" />
              <h3 className="text-2xl font-semibold text-white mb-3">Describe in Text</h3>
              <p className="text-gray-300 leading-relaxed">
                Tell us about your lawn's condition, soil type, and current issues for targeted advice
              </p>
            </motion.button>
          </motion.div>

          {/* Animated Content Area */}
          <AnimatePresence mode="wait">
            {selectedOption === 'image' && (
              <motion.div
                key="image-upload"
                variants={slideDownVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="bg-white/5 backdrop-blur-sm rounded-2xl p-8 border border-blue-500/20"
              >
                <div className="text-center">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                    className="mb-6"
                  >
                    <FaArrowDown className="text-3xl text-blue-400 mx-auto" />
                  </motion.div>
                  
                  <h3 className="text-2xl font-semibold text-white mb-4">Upload Your Lawn Image</h3>
                  
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      aria-label="Upload lawn image"
                    />

                    {/* Choose image button (select file locally) */}
                    <motion.button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className={`px-8 py-4 rounded-xl font-semibold text-lg transition-all duration-300 ${
                        isUploading
                          ? 'bg-gray-600 cursor-not-allowed'
                          : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg hover:shadow-blue-500/25'
                      } text-white`}
                    >
                      <span className="flex items-center gap-2">
                        <FaUpload />
                        {selectedFile ? 'Change Image' : 'Choose Image'}
                      </span>
                    </motion.button>

                    {/* Convert to GeoJSON (appears after a file is selected) */}
                    {selectedFile && (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
                        <div className="text-sm text-gray-300 mb-2">Selected: {selectedFile.name}</div>
                        <motion.button
                          onClick={handleConvertToGeojson}
                          disabled={isUploading || uploadSuccess}
                          whileHover={{ scale: 1.03 }}
                          className={`px-6 py-2 rounded-md font-medium text-sm transition-colors ${isUploading || uploadSuccess ? 'bg-gray-600 cursor-not-allowed' : 'bg-gradient-to-r from-blue-500 to-teal-500'}`}
                        >
                          {isUploading ? <span className="flex items-center gap-2"><FaSpinner className="animate-spin"/> Converting...</span> : uploadSuccess ? <span className="flex items-center gap-2"><FaCheck/> GeoJSON Saved</span> : 'Convert to GeoJSON'}
                        </motion.button>
                      </motion.div>
                    )}
                  </motion.div>
                  
                  <p className="text-gray-400 text-sm mt-4">
                    Supported formats: JPG, PNG, WebP (Max 10MB)
                  </p>
                  {/* Upload error */}
                  {uploadError && (
                    <div className="mt-4 text-sm text-red-400">{uploadError}</div>
                  )}

                  {/* GeoJSON preview / action area is rendered below so both image and text flows share it */}
                </div>
              </motion.div>
            )}

            {selectedOption === 'text' && !geojson && (
              <motion.div
                key="text-input"
                variants={slideDownVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="bg-white/5 backdrop-blur-sm rounded-2xl p-8 border border-purple-500/20"
              >
                <div>
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                    className="text-center mb-6"
                  >
                    <FaArrowDown className="text-3xl text-purple-400 mx-auto" />
                  </motion.div>
                  
                  <h3 className="text-2xl font-semibold text-white mb-4 text-center">Describe Your Lawn</h3>
                  
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="space-y-4"
                  >
                    {/* Chat messages */}
                    <div className="max-h-48 overflow-auto p-3 bg-black/20 rounded-md text-left text-sm text-gray-100">
                      {messages.length === 0 ? (
                        <div className="text-gray-400">No conversation yet. Describe your lawn and the assistant will ask follow-ups if needed.</div>
                      ) : (
                        messages.map((m, idx) => (
                          <div key={idx} className={`mb-2 ${m.role === 'user' ? 'text-right' : 'text-left'}`}>
                            <div className={`inline-block px-3 py-1 rounded ${m.role === 'user' ? 'bg-blue-600/40' : 'bg-white/6'}`}>{m.text}</div>
                          </div>
                        ))
                      )}
                    </div>

                    <textarea
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="Tell us about your lawn... (e.g., 'My lawn has brown patches, clay soil, and receives 6 hours of sunlight daily. I water it twice a week but it still looks dry.')"
                      className="w-full h-32 p-4 bg-white/5 border border-purple-500/30 rounded-xl text-white placeholder-gray-400 focus:border-purple-400 focus:outline-none resize-none"
                    />
                    
                    <div className="flex justify-center">
                      <motion.button
                        onClick={handleTextSubmit}
                        disabled={!textInput.trim() || isProcessing}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className={`px-8 py-4 rounded-xl font-semibold text-lg transition-all duration-300 ${
                          !textInput.trim() || isProcessing
                            ? 'bg-gray-600 cursor-not-allowed'
                            : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-lg hover:shadow-purple-500/25'
                        } text-white`}
                      >
                        {isProcessing ? (
                          <span className="flex items-center gap-2">
                            <FaSpinner className="animate-spin" />
                            Processing...
                          </span>
                        ) : (
                          'Analyze My Lawn'
                        )}
                      </motion.button>
                    </div>
                  </motion.div>
                  
                  <p className="text-gray-400 text-sm mt-4 text-center">
                    Include details about soil type, sunlight exposure, current issues, and watering schedule
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Shared GeoJSON / Plan card --- appears when geojson is present from either image or text flow */}
          <AnimatePresence>
            {Boolean(geojson) && (
              <motion.div
                key="shared-geojson-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.5 }}
                className="mt-6 bg-white/3 p-4 rounded-lg border border-blue-400/20 max-w-4xl mx-auto"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-green-300 font-semibold">GeoJSON produced</div>
                    <div className="text-xs text-gray-300 mt-1">Ready to generate plan</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <motion.button
                      onClick={handleCreatePlan}
                      whileHover={{ scale: 1.03 }}
                      disabled={isProcessing}
                      className={`px-4 py-2 rounded-md font-medium text-sm transition-colors ${isProcessing ? 'bg-gray-600 cursor-not-allowed' : 'bg-gradient-to-r from-purple-600 to-blue-600'}`}
                    >
                      {isProcessing ? <span className="flex items-center gap-2"><FaSpinner className="animate-spin"/> Running optimizer (this may take a few seconds)...</span> : <span className="flex items-center gap-2"><FaCheck/> Convert to plan.json</span>}
                    </motion.button>
                  </div>
                </div>

                {planError && <div className="mt-2 text-sm text-red-400">{planError}</div>}

                {Boolean(plan) && (
                  <div className="mt-3 text-xs text-gray-200 text-left">
                    <div className="font-semibold mb-2">Plan produced and saved to Database:</div>
                    <pre className="overflow-auto max-h-60 text-[12px] bg-black/30 p-3 rounded text-left whitespace-pre-wrap break-words">{typeof plan === 'string' ? plan : JSON.stringify(plan, null, 2)}</pre>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Tips Section */}
          {!selectedOption && (
            <motion.div
              variants={itemVariants}
              className="mt-16 bg-white/5 backdrop-blur-sm rounded-2xl p-8 border border-blue-500/20"
            >
              <h3 className="text-2xl font-semibold text-white mb-6 text-center">💡 Tips for Better Results</h3>
              <div className="grid md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="text-blue-400 text-2xl mb-2">📸</div>
                  <h4 className="text-lg font-semibold text-white mb-2">Clear Photos</h4>
                  <p className="text-gray-300 text-sm">Take photos in good lighting showing the overall lawn condition</p>
                </div>
                <div className="text-center">
                  <div className="text-green-400 text-2xl mb-2">📝</div>
                  <h4 className="text-lg font-semibold text-white mb-2">Detailed Descriptions</h4>
                  <p className="text-gray-300 text-sm">Include soil type, sunlight, current issues, and maintenance routine</p>
                </div>
                <div className="text-center">
                  <div className="text-purple-400 text-2xl mb-2">🎯</div>
                  <h4 className="text-lg font-semibold text-white mb-2">Be Specific</h4>
                  <p className="text-gray-300 text-sm">The more details you provide, the more accurate our recommendations will be</p>
                </div>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Optimizer;
