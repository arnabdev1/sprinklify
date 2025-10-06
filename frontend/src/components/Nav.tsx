import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useUserContext } from '../UserContext';

const links = [
    {
        name: "Home",
        path: "/home",
    },
    {
        name: "Optimizer",
        path: "/optimizer",
    },
    {
        name: "Dashboard",
        path: "/dashboard",
    },
    {
        name: "Lawn Advisor",
        path: "/advisor",
    },
    {
        name: "Drone",
        path: "/drone",
    },
];

const Nav: React.FC = () => {
    const { login, setLogin } = useUserContext();
    const location = useLocation();
    const navigate = useNavigate();
    
    const logout = () => {
        setLogin(false);
        navigate("/");
    };

    return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-b from-black/30 via-black/20 to-black/5 backdrop-blur-md border-b border-blue-900/30">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <div className="flex items-center space-x-8">
                        <Link to="/home" className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
                            Sprinklify
                        </Link>
                        {login && 
                            links.map((link) => (
                                <Link
                                    to={link.path}
                                    key={link.path}
                                    className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 ${
                                        location.pathname === link.path
                                            ? "text-white underline decoration-blue-400 underline-offset-4"
                                            : "text-gray-300 hover:text-white hover:underline hover:decoration-blue-600 hover:underline-offset-4"
                                    }`}
                                >
                                    {link.name}
                                </Link>
                            ))      
                        }
                    </div>
                    {login && (
                        <button 
                            onClick={logout}
                            className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-medium transition-all duration-300 hover:from-blue-700 hover:to-purple-700 hover:scale-105 shadow-lg hover:shadow-blue-500/25"
                        >
                            Logout
                        </button>
                    )}
                </div>
            </div>
        </nav>
    );
};

export default Nav;
