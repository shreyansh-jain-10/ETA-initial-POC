import React from 'react';
import './App.css';

const profiles = [
  {
    id: 1,
    name: 'Elon Musk',
    handle: '@elonmusk',
    message: 'Hey Elon! Loved your recent post about Mars colonization. Would love to connect about sustainable space travel initiatives.'
  },
  {
    id: 2,
    name: 'Cristiano Ronaldo',
    handle: '@cristiano',
    message: 'Hi Cristiano! Huge fan of your dedication. I\'m working on a sports tech project and would value your perspective on athlete performance tracking.'
  },
  {
    id: 3,
    name: 'Selena Gomez',
    handle: '@selenagomez',
    message: 'Hi Selena! Your mental health advocacy is inspiring. I\'m building a wellness platform and would love to learn from your approach to authentic connection.'
  }
];

function truncateMessage(message, maxLength = 100) {
  if (message.length <= maxLength) return message;
  return message.substring(0, maxLength) + '...';
}

function App() {
  const [loading, setLoading] = React.useState(null);

  const handleSendDM = async (profile) => {
    try {
      setLoading(profile.id);
      
      if (window.electronAPI) {
        const username = profile.handle.replace('@', '');
        const result = await window.electronAPI.sendDM(username, profile.message);
        
        if (result.success) {
          console.log(`Opening Instagram DM for ${username}`);
          // Small delay to show loading state
          setTimeout(() => setLoading(null), 500);
        } else {
          console.error('Failed to open Instagram window:', result.error);
          setLoading(null);
          alert(`Failed to open Instagram: ${result.error || 'Unknown error'}\n\nTry using "Open in Browser" instead.`);
        }
      } else {
        // Fallback for development/testing
        console.log('Would send DM to:', profile.handle, 'with message:', profile.message);
        setLoading(null);
        alert(`Development mode: Would send DM to ${profile.handle}\n\nMessage: ${profile.message}`);
      }
    } catch (error) {
      console.error('Error sending DM:', error);
      setLoading(null);
      alert(`Error: ${error.message || 'An unexpected error occurred'}\n\nTry using "Open in Browser" instead.`);
    }
  };

  const handleOpenInBrowser = async (profile) => {
    try {
      if (window.electronAPI && window.electronAPI.openDMBrowser) {
        const username = profile.handle.replace('@', '');
        const result = await window.electronAPI.openDMBrowser(username, profile.message);
        
        if (result.success) {
          if (result.message) {
            alert(result.message);
          }
        } else {
          alert(`Failed to open browser: ${result.error || 'Unknown error'}`);
        }
      } else {
        // Fallback - construct URL manually
        const username = profile.handle.replace('@', '');
        const url = `https://www.instagram.com/direct/t/${username}/`;
        window.open(url, '_blank');
        alert(`Opened Instagram in browser.\n\nPlease paste this message manually:\n\n${profile.message}`);
      }
    } catch (error) {
      console.error('Error opening in browser:', error);
      alert(`Error: ${error.message || 'An unexpected error occurred'}`);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Instagram DM Sender
          </h1>
          <p className="text-lg text-gray-600">
            Send direct messages to your favorite profiles
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {profiles.map((profile) => (
            <div
              key={profile.id}
              className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow duration-300"
            >
              <div className="p-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  {profile.name}
                </h2>
                <p className="text-sm text-gray-500 mb-4">
                  {profile.handle}
                </p>
                <div className="mb-6">
                  <p className="text-gray-700 text-sm leading-relaxed">
                    {truncateMessage(profile.message)}
                  </p>
                </div>
                <div className="space-y-2">
                  <button
                    onClick={() => handleSendDM(profile)}
                    disabled={loading === profile.id}
                    className={`w-full font-semibold py-3 px-4 rounded-lg transition-all duration-200 transform focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
                      loading === profile.id
                        ? 'bg-indigo-400 cursor-not-allowed'
                        : 'bg-indigo-600 hover:bg-indigo-700 hover:scale-105 active:scale-95'
                    } text-white`}
                  >
                    {loading === profile.id ? (
                      <span className="flex items-center justify-center">
                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Opening...
                      </span>
                    ) : (
                      'Send DM (In App)'
                    )}
                  </button>
                  <button
                    onClick={() => handleOpenInBrowser(profile)}
                    disabled={loading === profile.id}
                    className="w-full font-medium py-2 px-4 rounded-lg transition-all duration-200 bg-gray-100 hover:bg-gray-200 text-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2 text-sm"
                  >
                    Open in Browser
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default App;

