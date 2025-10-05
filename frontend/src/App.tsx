import React, { useState, useEffect, useRef } from "react";
import { motion, useInView } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import TextAnim from "./components/TextAnim";
import { useUserContext } from "./UserContext";
import { FaArrowRight, FaStar, FaLeaf } from "react-icons/fa";

const App: React.FC = () => {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const heroRef = useRef<HTMLDivElement | null>(null);
  const buttonsRef = useRef<HTMLDivElement | null>(null);
  const isHeroInView = useInView(heroRef, { once: true });
  const isButtonsInView = useInView(buttonsRef, { once: true });
  const navigate = useNavigate();
  const { login } = useUserContext();

  useEffect(() => {
    if (login) navigate("/home");

    const handleMouseMove = (e: MouseEvent) => {
      setMousePosition({ x: e.clientX, y: e.clientY });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [login, navigate]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.3,
        delayChildren: 0.2
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 50 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: "easeOut"
      }
    }
  };

  const buttonVariants = {
    hidden: { opacity: 0, scale: 0.8 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: {
        duration: 0.6,
        ease: "easeOut"
      }
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-transparent">
      {/* Animated overlay effects */}
      <div className="fixed inset-0 z-0">
        <div 
          className="absolute w-96 h-96 rounded-full opacity-10 blur-3xl transition-all duration-1000"
          style={{
            background: 'radial-gradient(circle, #0f3460 0%, transparent 70%)',
            left: `${mousePosition.x / 30}px`,
            top: `${mousePosition.y / 30}px`,
          }}
        />
        <div 
          className="absolute w-64 h-64 rounded-full opacity-15 blur-2xl transition-all duration-1000"
          style={{
            background: 'radial-gradient(circle, #533483 0%, transparent 70%)',
            right: `${mousePosition.x / 40}px`,
            bottom: `${mousePosition.y / 40}px`,
          }}
        />
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen px-4">
        <motion.div
          ref={heroRef}
          initial="hidden"
          animate={isHeroInView ? "visible" : "hidden"}
          variants={containerVariants}
          className="text-white max-w-5xl mx-auto text-center mb-16"
        >
          {/* Floating icons */}
          {/* <motion.div
            variants={itemVariants}
            className="flex justify-center mb-6"
          >
            <motion.div
              animate={{ 
                rotate: [0, 10, -10, 0],
                scale: [1, 1.1, 1]
              }}
              transition={{ 
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="text-6xl text-blue-400 opacity-80"
            >
              <FaStar />
            </motion.div>
          </motion.div> */}

          {/* Main Title */}
          <motion.div variants={itemVariants} className="mb-8">
            <h1 className="text-7xl md:text-8xl lg:text-9xl font-bold mb-6 bg-gradient-to-r from-blue-400 via-purple-500 to-blue-600 bg-clip-text text-transparent leading-tight">
              <TextAnim text="Sprinklify" duration={3} />
            </h1>
            <motion.p 
              variants={itemVariants}
              className="text-xl md:text-2xl lg:text-3xl text-gray-200 max-w-4xl mx-auto leading-relaxed font-light"
            >
              Transform your lawn care with{" "}
              <span className="text-blue-400 font-semibold">AI-powered irrigation</span>{" "}
              optimization. Save water, save time, and achieve the perfect lawn you've always dreamed of.
            </motion.p>
          </motion.div>

          {/* Features Preview */}
          {/* <motion.div
            variants={itemVariants}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12 max-w-4xl mx-auto"
          >
            <motion.div
              whileHover={{ scale: 1.05, y: -5 }}
              className="bg-white/10 backdrop-blur-sm rounded-xl p-6 border border-blue-500/30 hover:border-blue-400/50 transition-all duration-300"
            >
              <FaLeaf className="text-3xl text-green-400 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-white mb-2">Smart Watering</h3>
              <p className="text-gray-300 text-sm">AI adapts to your lawn's needs</p>
            </motion.div>
            
            <motion.div
              whileHover={{ scale: 1.05, y: -5 }}
              className="bg-white/10 backdrop-blur-sm rounded-xl p-6 border border-blue-500/30 hover:border-blue-400/50 transition-all duration-300"
            >
              <div className="text-3xl text-blue-400 mx-auto mb-3">💧</div>
              <h3 className="text-lg font-semibold text-white mb-2">Save 40% Water</h3>
              <p className="text-gray-300 text-sm">Efficient irrigation system</p>
            </motion.div>
            
            <motion.div
              whileHover={{ scale: 1.05, y: -5 }}
              className="bg-white/10 backdrop-blur-sm rounded-xl p-6 border border-blue-500/30 hover:border-blue-400/50 transition-all duration-300"
            >
              <div className="text-3xl text-purple-400 mx-auto mb-3">🎯</div>
              <h3 className="text-lg font-semibold text-white mb-2">Perfect Results</h3>
              <p className="text-gray-300 text-sm">Achieve your dream lawn</p>
            </motion.div>
          </motion.div> */}
        </motion.div>

        {/* Action Buttons */}
        <motion.div
          ref={buttonsRef}
          initial="hidden"
          animate={isButtonsInView ? "visible" : "hidden"}
          variants={containerVariants}
          className="flex flex-col sm:flex-row justify-center items-center gap-6"
        >
          <motion.div variants={buttonVariants}>
            <Link to="/login">
              <motion.button
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                className="group relative px-8 py-4 bg-gradient-to-r from-blue-600/80 to-purple-600/80 backdrop-blur-sm border border-blue-400/50 rounded-2xl shadow-2xl hover:shadow-blue-500/25 transition-all duration-300 overflow-hidden"
              >
                <span className="relative z-10 flex items-center gap-3 text-white text-xl font-semibold">
                  Login
                  <FaArrowRight className="group-hover:translate-x-1 transition-transform duration-300" />
                </span>
                <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-purple-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </motion.button>
            </Link>
          </motion.div>

          <motion.div variants={buttonVariants}>
            <Link to="/signup">
              <motion.button
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                className="group relative px-8 py-4 bg-transparent border-2 border-white/50 backdrop-blur-sm rounded-2xl shadow-2xl hover:shadow-white/25 transition-all duration-300 overflow-hidden"
              >
                <span className="relative z-10 flex items-center gap-3 text-white text-xl font-semibold">
                  Sign Up
                  <FaArrowRight className="group-hover:translate-x-1 transition-transform duration-300" />
                </span>
                <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </motion.button>
            </Link>
          </motion.div>
        </motion.div>
      </div>

      {/* Elegant Footer */}
      <motion.footer
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.5, duration: 0.8 }}
        className="fixed bottom-0 left-0 right-0 z-20 bg-black/20 backdrop-blur-md border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex justify-center items-center">
            <p className="text-gray-300 text-sm font-light">
              © 2024 Sprinklify • Revolutionizing lawn care with AI • 
              <span className="text-blue-400 ml-2">Save water, grow better</span>
            </p>
          </div>
        </div>
      </motion.footer>
    </div>
  );
};

export default App;