// Runs before every test file. The texts of the editor are registered when `shell/editorTexts` is
// loaded, and that module and the text modules it gathers import each other. Loaded first, as the app
// does, every text is there; entered through one of the others, the bundle would miss that module's
// texts for the rest of the worker (the test files of a worker share their modules).
import './shell/editorTexts';
import { useMediaStore } from './shell/media';

// The store of chosen pictures is one per module graph, keyed by document id, and those ids start
// again in every test runtime: each file starts with it empty.
useMediaStore.setState({ chosen: {} });
