import fs from 'fs';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
if (!fs.existsSync(manifestPath)) {
  console.error('AndroidManifest.xml not found at', manifestPath);
  process.exit(1);
}

let xml = fs.readFileSync(manifestPath, 'utf-8');

const intentFilter = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="file" />
                <data android:scheme="content" />
                <data android:mimeType="application/epub+zip" />
                <data android:mimeType="application/pdf" />
                <data android:mimeType="text/plain" />
                <data android:mimeType="application/octet-stream" />
                <data android:mimeType="application/zip" />
            </intent-filter>
`;

if (!xml.includes('application/epub+zip')) {
  xml = xml.replace(/<\/activity>/, `${intentFilter}        </activity>`);
  fs.writeFileSync(manifestPath, xml, 'utf-8');
  console.log('Patched AndroidManifest.xml with book VIEW intent-filter');
}

// Copy Reeden icon to Android mipmap folders
const iconSrc = 'build/icon.png';
if (fs.existsSync(iconSrc)) {
  for (const density of ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi']) {
    const dir = `android/app/src/main/res/${density}`;
    if (fs.existsSync(dir)) {
      fs.copyFileSync(iconSrc, `${dir}/ic_launcher.png`);
      fs.copyFileSync(iconSrc, `${dir}/ic_launcher_round.png`);
      fs.copyFileSync(iconSrc, `${dir}/ic_launcher_foreground.png`);
    }
  }
  console.log('Copied Reeden app icon to Android mipmap resources');
}
