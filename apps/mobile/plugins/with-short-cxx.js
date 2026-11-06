// Windows only: moves CMake staging folders to a short path and uses a newer CMake, because
// native object paths overflow the 260-character limit otherwise. Linux builds on EAS are untouched.
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// semblee: short cxx path';
const SNIPPET = `
${MARKER}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  subprojects { sub ->
    ['com.android.library', 'com.android.application'].each { id ->
      sub.plugins.withId(id) {
        if (['app', 'react-native-reanimated', 'react-native-worklets'].contains(sub.name)) {
          sub.android.externalNativeBuild.cmake.buildStagingDirectory = new File("C:/sbx/\${sub.name.take(8)}")
          sub.android.externalNativeBuild.cmake.version = '3.31.6' // ninja 1.12 handles long paths
        }
      }
    }
  }
}
`;

module.exports = (config) =>
  withProjectBuildGradle(config, (mod) => {
    // Must run first: the expo root plugin evaluates :app before the end of this file.
    if (!mod.modResults.contents.includes(MARKER)) {
      mod.modResults.contents = SNIPPET + mod.modResults.contents;
    }
    return mod;
  });
