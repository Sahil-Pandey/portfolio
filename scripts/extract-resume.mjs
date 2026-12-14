import fs from 'fs';
import { PDFParse } from 'pdf-parse';

const parser = new PDFParse({ data: fs.readFileSync('public/Sahil-Pandey-Resume.pdf') });
const text = await parser.getText();
console.log(text.text);
