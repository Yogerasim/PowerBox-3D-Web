# PowerBox 3D Web

Интерактивная 3D-презентация PowerBox — восьмиканального контроллера для световых и медиаинсталляций.

Основная ссылка и `viewer.html` сразу открывают презентацию. `?lang=en` переключает
язык на английский, `?story=0` открывает технический Scene Lab. Главный экран
запускается после загрузки без дополнительной заставки. Сайт пробует включить
звук автоматически; если браузер требует действие пользователя, звук включается
первым нажатием или кнопкой в верхнем правом углу. Этой же кнопкой его можно выключить.

## Stack

- Vite
- TypeScript
- Three.js
- GSAP + ScrollTrigger
- postprocessing
- glTF / GLB
- Blender
- glTF Transform

## Blender scenes

- `blender/PowerBox_MASTER.blend` — главная авторская сцена.
- `blender/PowerBox_WEB_EXPORT.blend` — копия для web-оптимизации и GLB-экспорта.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm test
npm run preview
```

Сборка оптимизирует только файлы в `dist/`: исключает внутренние платы (`Chip`),
клеммы (`Wagos`), внутреннюю проводку (`Wire`) и внутренний объект `Details_Box/Block`.
Внешняя проводка (`Wire 2`), корпус, разъёмы и восемь светильников сохраняются.
Текстуры переводятся в WebP только при уменьшении размера и полном совпадении
декодированных пикселей. Исходные GLB и Blender-сцены не изменяются.
Результат сборки: `dist/assets/models/optimization-report.json`.

Для редактирования полной исходной сцены используйте `npm run viewer:dev`.

## GLB tools

```bash
npm run model:inspect
npm run model:validate
```
