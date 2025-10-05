import React from 'react';

const GlobalBackground: React.FC = () => {
  return (
    <video
      autoPlay
      loop
      muted
      playsInline
      className="opacity-40 fixed top-0 left-0 w-full h-full object-cover z-[-1]"
    >
      <source src="/earthbg_low.mp4" type="video/mp4" />
      Your browser does not support the video tag.
    </video>
  );
};

export default GlobalBackground;
