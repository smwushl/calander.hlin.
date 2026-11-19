import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '15mb' }));

  app.post('/api/parse-timetable', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: '시간표 이미지 데이터가 필요합니다.' });
        return;
      }

      const ai = getGeminiClient();
      const safeMimeType =
        typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/png';

      const prompt = [
        '이 대학교 시간표 캡쳐 이미지에서 모든 수업 블록을 정확히 추출해 주세요.',
        '규칙:',
        '1. 각 수업의 과목명(title), 요일 번호(weekday: 일=0, 월=1, 화=2, 수=3, 목=4, 금=5, 토=6), 시작 시간(time: HH:mm 24시간제), 종료 시간(endTime: HH:mm 24시간제), 강의실 또는 교수명(locationOrCourse)을 추출합니다.',
        '2. 같은 과목이 여러 요일 또는 다른 시간대에 있으면 각각 별도 항목으로 반환하세요.',
        '3. 시간표 격자 눈금(예: 오전 9시~오후 6시 또는 1교시=09:00 등)을 기준으로 시작/종료 시간을 5분 단위로 정확히 추정하세요.',
        '4. 강의실 정보가 이미지에 없으면 locationOrCourse는 빈 문자열로 두세요.',
        '5. 이미지가 시간표가 아니거나 수업을 찾을 수 없으면 빈 배열 []을 반환하세요.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMimeType,
                data: imageBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: '수업명 또는 과목명',
                },
                weekday: {
                  type: Type.INTEGER,
                  description: '요일 인덱스 (0: 일, 1: 월, 2: 화, 3: 수, 4: 목, 5: 금, 6: 토)',
                },
                time: {
                  type: Type.STRING,
                  description: '시작 시간 (HH:mm 24시간 형식)',
                },
                endTime: {
                  type: Type.STRING,
                  description: '종료 시간 (HH:mm 24시간 형식)',
                },
                locationOrCourse: {
                  type: Type.STRING,
                  description: '강의실 또는 담당 교수 (없으면 빈 문자열)',
                },
              },
              required: ['title', 'weekday', 'time', 'endTime'],
            },
          },
        },
      });

      const rawText = (response.text ?? '[]').trim();
      const parsed = JSON.parse(rawText);

      if (!Array.isArray(parsed)) {
        res.status(502).json({ error: '시간표 분석 결과 형식이 올바르지 않습니다.' });
        return;
      }

      const sanitized = parsed
        .filter((item) => item && typeof item.title === 'string' && item.title.trim().length > 0)
        .map((item) => ({
          title: String(item.title).trim(),
          weekday: Math.max(0, Math.min(6, Number(item.weekday) || 1)),
          time: /^\d{1,2}:\d{2}$/.test(String(item.time ?? ''))
            ? String(item.time).padStart(5, '0')
            : '09:00',
          endTime: /^\d{1,2}:\d{2}$/.test(String(item.endTime ?? ''))
            ? String(item.endTime).padStart(5, '0')
            : '10:30',
          locationOrCourse:
            typeof item.locationOrCourse === 'string' && item.locationOrCourse.trim()
              ? item.locationOrCourse.trim()
              : undefined,
        }));

      res.json({ classes: sanitized });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '시간표 이미지 분석 중 오류가 발생했습니다.';
      const status =
        message.includes('GEMINI_API_KEY') || message.includes('API_KEY')
          ? 500
          : 502;
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
