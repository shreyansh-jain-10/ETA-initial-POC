# Instagram DM Sender - Electron Desktop App

A modern Electron desktop application for sending Instagram direct messages with pre-filled content.

## Features

- ✨ Clean, modern UI with Tailwind CSS
- 🎯 Three pre-configured profiles with custom messages
- 🔒 Secure Instagram integration
- 🌍 Cross-platform support (Windows, Mac, Linux)
- ⚡ Automatic message injection
- 🎨 Beautiful gradient design with hover effects

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn

## Installation

1. Clone or navigate to this directory
2. Install dependencies:
```bash
npm install
```

## Development

Run the app in development mode:
```bash
npm run dev
```

This will:
- Start the React development server on http://localhost:3000
- Launch Electron when React is ready
- Open DevTools automatically

## Production Build

1. Build the React app:
```bash
npm run build
```

2. Run the Electron app:
```bash
npm start
```

3. (Optional) Create distributable packages:
```bash
npm run build:electron
```

## Usage

1. Launch the application
2. Click **Send DM (In App)** on any profile card
3. A new Electron window opens on the selected profile
4. Log in to Instagram if prompted, then click the **Message** button on the profile
5. As soon as Instagram opens the DM composer, the app auto-fills the prepared message (watch for the green confirmation toast)
6. Review the message and press **Send** manually
7. If the in-app window keeps failing, click **Open in Browser** and paste the message yourself

## Profile Data

The app comes with three pre-configured profiles:

1. **Elon Musk** (@elonmusk) - Space travel message
2. **Cristiano Ronaldo** (@cristiano) - Sports tech message
3. **Selena Gomez** (@selenagomez) - Wellness platform message

## Technical Details

- **Electron**: Desktop app framework
- **React**: UI library with hooks
- **Tailwind CSS**: Utility-first CSS framework
- **Context Isolation**: Enabled for security
- **Node Integration**: Disabled for security
- **IPC Communication**: Secure via preload script

## Security

- ✅ Uses `contextIsolation: true` and `nodeIntegration: false`
- ✅ Secure IPC communication via preload script
- ✅ Web security enabled for Instagram window
- ✅ Input validation and sanitization

## Error Handling

- Navigation error handling
- Message injection timeout (10 seconds)
- User-friendly error messages
- Loading states for better UX

## Notes

- ⚠️ Instagram requires you to be logged in to send DMs
- ⚠️ The app opens Instagram in a browser window - you'll need to log in if not already
- ⚠️ Message injection happens automatically after the page loads (2-10 second delay)
- ⚠️ The app tries multiple selectors to find the message input
- ⚠️ If injection fails, you'll see an alert and can type manually

## Troubleshooting

**Message not injecting?**
- Wait up to 10 seconds for Instagram to fully load
- Check browser console for errors
- Try manually typing if automatic injection fails

**Window not opening?**
- Check your internet connection
- Ensure Instagram is accessible
- Check console for error messages

## License

MIT

