import fs from 'fs';

const plistPath = 'ios/App/App/Info.plist';
if (!fs.existsSync(plistPath)) {
  console.error('Info.plist not found at', plistPath);
  process.exit(1);
}

let plist = fs.readFileSync(plistPath, 'utf-8');

const docTypesBlock = `
	<key>UIFileSharingEnabled</key>
	<true/>
	<key>LSSupportsOpeningDocumentsInPlace</key>
	<false/>
	<key>CFBundleDocumentTypes</key>
	<array>
		<dict>
			<key>CFBundleTypeName</key>
			<string>E-Book and Document</string>
			<key>CFBundleTypeRole</key>
			<string>Viewer</string>
			<key>LSHandlerRank</key>
			<string>Alternate</string>
			<key>LSItemContentTypes</key>
			<array>
				<string>org.idpf.epub-container</string>
				<string>com.adobe.pdf</string>
				<string>public.plain-text</string>
				<string>public.text</string>
				<string>public.html</string>
				<string>public.rtf</string>
				<string>public.archive</string>
				<string>public.zip-archive</string>
				<string>public.data</string>
				<string>public.content</string>
				<string>public.item</string>
			</array>
		</dict>
	</array>
`;

let changed = false;
if (!plist.includes('CFBundleDocumentTypes')) {
  plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, `${docTypesBlock}</dict>\n</plist>\n`);
  changed = true;
  console.log('Successfully patched CFBundleDocumentTypes into', plistPath);
} else {
  console.log('CFBundleDocumentTypes already present in', plistPath);
}

const backgroundAudioBlock = `
	<key>UIBackgroundModes</key>
	<array>
		<string>audio</string>
	</array>
`;

if (!plist.includes('UIBackgroundModes')) {
  plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, `${backgroundAudioBlock}</dict>\n</plist>\n`);
  changed = true;
  console.log('Successfully patched UIBackgroundModes (audio) into', plistPath);
} else {
  console.log('UIBackgroundModes already present in', plistPath);
}

if (changed) {
  fs.writeFileSync(plistPath, plist, 'utf-8');
}
