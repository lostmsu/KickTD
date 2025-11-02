import { TelegramClient, Api, sessions } from 'telegram';
import { computeCheck, computeDigest } from 'telegram/Password.js';
window.GramJS = { TelegramClient, Api, sessions, Password: { computeCheck, computeDigest } };
