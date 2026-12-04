/* Step 11, variant C. The example package: eight questions written for the six paths, and a bank of 200 for scale.
   Every question is the XML an editor would hold; the prototype parses it with the model and works on that tree. */
var FIX = (function () {
  var ASI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0', LOC301 = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd', LOC300 = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0_v1p0.xsd';
  var RPT = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/';
  function head(id, title, extra, old) { return '<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="' + ASI + '" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="' + ASI + ' ' + (old ? LOC300 : LOC301) + '" identifier="' + id + '" title="' + title + '" adaptive="false" time-dependent="false"' + (extra === undefined ? ' xml:lang="en"' : extra) + '>\n'; }
  var END = '</qti-assessment-item>\n';
  var score = '  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">\n    <qti-default-value><qti-value>0</qti-value></qti-default-value>\n  </qti-outcome-declaration>\n';
  var fb = '  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>\n';
  function resp(id, card, type, correct) { return '  <qti-response-declaration identifier="' + id + '" cardinality="' + card + '" base-type="' + type + '"' + (correct ? '>\n    <qti-correct-response>' + correct.map(function (v) { return '<qti-value>' + v + '</qti-value>'; }).join('') + '</qti-correct-response>\n  </qti-response-declaration>\n' : '/>\n'); }
  function setId(id, v, ind) { return ind + '<qti-set-outcome-value identifier="' + id + '"><qti-base-value base-type="identifier">' + v + '</qti-base-value></qti-set-outcome-value>\n'; }
  var one = '<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>\n';
  /* right: one point and FEEDBACK "right"; else FEEDBACK "wrong" */
  function rightWrong(more) { return '  <qti-response-processing>\n    <qti-response-condition>\n      <qti-response-if>\n        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>\n        ' + one + setId('FEEDBACK', 'right', '        ') + (more || '') + '      </qti-response-if>\n      <qti-response-else>\n' + setId('FEEDBACK', 'wrong', '        ') + '      </qti-response-else>\n    </qti-response-condition>\n  </qti-response-processing>\n'; }
  function choices(list, ind) { return list.map(function (c) { return ind + '<qti-simple-choice identifier="' + c[0] + '"' + (c[2] || '') + '>' + c[1] + '</qti-simple-choice>\n'; }).join(''); }

  /* 1. a choice question with feedback: a pop-up, a block, an inline remark, a note for the scorer */
  var q1 = head('high-tide', 'High tide') + resp('RESPONSE', 'single', 'identifier', ['moon']) + score + fb +
    '  <qti-item-body>\n    <p>Twice a day the sea rises and falls along the coast.<qti-feedback-inline outcome-identifier="FEEDBACK" identifier="right" show-hide="show"> You knew why.</qti-feedback-inline></p>\n' +
    '    <qti-rubric-block view="scorer" use="scoring">\n      <qti-content-body><p>One point for “the moon”. No points for “the sun”, although the sun does add to the tide.</p></qti-content-body>\n    </qti-rubric-block>\n' +
    '    <qti-choice-interaction response-identifier="RESPONSE" shuffle="true" max-choices="1">\n      <qti-prompt>What is the main cause of the tides?</qti-prompt>\n' + choices([['wind', 'The wind'], ['moon', 'The pull of the moon'], ['sun', 'The heat of the sun'], ['none', 'None of these', ' fixed="true"']], '      ') + '    </qti-choice-interaction>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="wrong" show-hide="show">\n      <qti-content-body><p>Not yet. Think of what pulls on the water from far away.</p></qti-content-body>\n    </qti-feedback-block>\n  </qti-item-body>\n' + rightWrong() +
    '  <qti-modal-feedback outcome-identifier="FEEDBACK" identifier="right" show-hide="show" title="Right">\n    <qti-content-body><p>The moon pulls the water towards it. The sun helps a little.</p></qti-content-body>\n  </qti-modal-feedback>\n' + END;

  /* 2. feedback that never shows: the rules give "right" or "wrong", the feedback waits for "incorrect" */
  var q2 = head('spring-tide', 'Spring tide') + resp('RESPONSE', 'single', 'identifier', ['full']) + score + fb +
    '  <qti-item-body>\n    <qti-choice-interaction response-identifier="RESPONSE" shuffle="false" max-choices="1">\n      <qti-prompt>When is the difference between high and low water largest?</qti-prompt>\n' + choices([['half', 'At half moon'], ['full', 'At full moon and new moon'], ['never', 'It is always the same']], '      ') + '    </qti-choice-interaction>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="incorrect" show-hide="show">\n      <qti-content-body><p>Look again at the picture of sun, earth and moon in one line.</p></qti-content-body>\n    </qti-feedback-block>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="right" show-hide="show">\n      <qti-content-body><p>Yes: sun and moon pull in one line then. That is spring tide.</p></qti-content-body>\n    </qti-feedback-block>\n  </qti-item-body>\n' + rightWrong() + END;

  /* 3. numbers that differ per student, with a condition */
  var tdecl = function (id, v) { return '  <qti-template-declaration identifier="' + id + '" cardinality="single" base-type="integer" math-variable="false" param-variable="false">\n    <qti-default-value><qti-value>' + v + '</qti-value></qti-default-value>\n  </qti-template-declaration>\n'; };
  var rnd = function (id, min, max) { return '    <qti-set-template-value identifier="' + id + '"><qti-random-integer min="' + min + '" max="' + max + '"/></qti-set-template-value>\n'; };
  var sumAB = '<qti-sum><qti-variable identifier="A"/><qti-variable identifier="B"/></qti-sum>';
  var q3 = head('dike-height', 'Water against the dike') + resp('RESPONSE', 'single', 'integer') + score + tdecl('A', 3) + tdecl('B', 4) +
    '  <qti-template-processing>\n' + rnd('A', 2, 9) + rnd('B', 1, 9) + '    <qti-template-constraint><qti-lt>' + sumAB + '<qti-base-value base-type="integer">10</qti-base-value></qti-lt></qti-template-constraint>\n    <qti-set-correct-response identifier="RESPONSE">' + sumAB + '</qti-set-correct-response>\n  </qti-template-processing>\n' +
    '  <qti-item-body>\n    <p>The dike is 10 m high. At low water the sea stands <qti-printed-variable identifier="A"/> m against the dike. The tide then rises <qti-printed-variable identifier="B"/> m.</p>\n' +
    '    <p>How high does the water stand at high tide? <qti-text-entry-interaction response-identifier="RESPONSE" expected-length="3"/> m</p>\n  </qti-item-body>\n  <qti-response-processing template="' + RPT + 'match_correct.xml"/>\n' + END;

  /* 4. words with extra content for students who need support (catalogs) */
  var card = function (support, text) { return '      <qti-card support="' + support + '">\n        <qti-html-content>' + text + '</qti-html-content>\n      </qti-card>\n'; };
  var q4 = head('ebb-and-flood', 'Ebb and flood') + resp('RESPONSE', 'single', 'identifier', ['back']) + score +
    '  <qti-item-body>\n    <p>At <span data-catalog-idref="cat-ebb">ebb</span> the water level falls. The <span class="qti-keyword-emphasis">lowest</span> level is called low water <span data-qti-suppress-tts="computer-read-aloud">(see fig. 2)</span>.</p>\n' +
    '    <p>The land that falls dry is the <span data-catalog-idref="cat-flat">tidal flat</span>.</p>\n' +
    '    <qti-choice-interaction response-identifier="RESPONSE" shuffle="false" max-choices="1">\n      <qti-prompt>Which way does the water flow at ebb?</qti-prompt>\n' + choices([['in', 'Towards the land'], ['back', 'Back to the sea'], ['still', 'It stands still']], '      ') + '    </qti-choice-interaction>\n  </qti-item-body>\n' +
    '  <qti-catalog-info>\n    <qti-catalog id="cat-ebb">\n' + card('spoken', 'ebb, the falling tide') + card('glossary-on-screen', 'Ebb: the hours in which the sea level falls.') +
    '      <qti-card support="keyword-translation">\n        <qti-card-entry xml:lang="nl" default="true">\n          <qti-html-content>eb</qti-html-content>\n        </qti-card-entry>\n        <qti-card-entry xml:lang="de">\n          <qti-html-content>Ebbe</qti-html-content>\n        </qti-card-entry>\n      </qti-card>\n    </qti-catalog>\n' +
    '    <qti-catalog id="cat-flat">\n' + card('glossary-on-screen', 'Tidal flat: sea floor that lies dry at low water.') + '    </qti-catalog>\n  </qti-catalog-info>\n  <qti-response-processing template="' + RPT + 'match_correct.xml"/>\n' + END;

  /* 5. an answer needs at least two choices; the question has its own words for that */
  var q5 = head('tidal-places', 'Where the tide comes') + '  <qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier">\n    <qti-correct-response><qti-value>wadden</qti-value><qti-value>scheldt</qti-value></qti-correct-response>\n    <qti-mapping default-value="0" lower-bound="0">\n      <qti-map-entry map-key="wadden" mapped-value="1"/>\n      <qti-map-entry map-key="scheldt" mapped-value="1"/>\n      <qti-map-entry map-key="lake" mapped-value="-1"/>\n      <qti-map-entry map-key="canal" mapped-value="-1"/>\n    </qti-mapping>\n  </qti-response-declaration>\n' + score +
    '  <qti-item-body>\n    <qti-choice-interaction response-identifier="RESPONSE" shuffle="false" min-choices="2" max-choices="3" data-min-selections-message="Choose at least two places." data-max-selections-message="Choose no more than three places.">\n      <qti-prompt>In which of these waters do you see ebb and flood? Choose two or three.</qti-prompt>\n' + choices([['wadden', 'The Wadden Sea'], ['lake', 'Lake IJssel'], ['scheldt', 'The Western Scheldt'], ['canal', 'The Amsterdam–Rhine Canal']], '      ') + '    </qti-choice-interaction>\n  </qti-item-body>\n  <qti-response-processing template="' + RPT + 'map_response.xml"/>\n' + END;

  /* 7. try again until right, with a hint button that costs no attempt */
  var q7 = head('neap-tide', 'Neap tide').replace('adaptive="false"', 'adaptive="true"') + resp('RESPONSE', 'single', 'identifier', ['half']) + resp('HINT', 'single', 'boolean') + score + fb +
    '  <qti-item-body>\n    <qti-choice-interaction response-identifier="RESPONSE" shuffle="false" max-choices="1">\n      <qti-prompt>When is the difference between high and low water smallest?</qti-prompt>\n' + choices([['half', 'At half moon'], ['full', 'At full moon'], ['new', 'At new moon']], '      ') + '    </qti-choice-interaction>\n' +
    '    <p><qti-end-attempt-interaction response-identifier="HINT" title="Show a hint" count-attempt="false"/></p>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="hint" show-hide="show">\n      <qti-content-body><p>Hint: at neap tide the sun and the moon pull at right angles.</p></qti-content-body>\n    </qti-feedback-block>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="wrong" show-hide="show">\n      <qti-content-body><p>No. Try again.</p></qti-content-body>\n    </qti-feedback-block>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="right" show-hide="show">\n      <qti-content-body><p>Right: that is neap tide.</p></qti-content-body>\n    </qti-feedback-block>\n  </qti-item-body>\n' +
    '  <qti-response-processing>\n    <qti-response-condition>\n      <qti-response-if>\n        <qti-variable identifier="HINT"/>\n' + setId('FEEDBACK', 'hint', '        ') + '      </qti-response-if>\n      <qti-response-else-if>\n        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>\n        ' + one + setId('FEEDBACK', 'right', '        ') + setId('completionStatus', 'completed', '        ') + '      </qti-response-else-if>\n      <qti-response-else>\n' + setId('FEEDBACK', 'wrong', '        ') + '      </qti-response-else>\n    </qti-response-condition>\n  </qti-response-processing>\n' + END;

  /* 8. things this player cannot run or that depend on who sits the test: a custom operator, a context value, a pattern */
  var q8 = head('storm-surge', 'Storm surge level') +
    '  <qti-context-declaration identifier="LEVEL" cardinality="single" base-type="identifier">\n    <qti-default-value><qti-value>basic</qti-value></qti-default-value>\n  </qti-context-declaration>\n' +
    resp('RESPONSE', 'single', 'float', ['3.9']) + score + '  <qti-outcome-declaration identifier="ROUNDED" cardinality="single" base-type="float"/>\n' + fb +
    '  <qti-item-body>\n    <p>In 1953 the water at Vlissingen rose to 4.55 m above mean sea level. Mean high water there is 0.65 m lower than in the question before.</p>\n' +
    '    <p>How far above mean high water was that? <qti-text-entry-interaction response-identifier="RESPONSE" expected-length="5" pattern-mask="[0-9]+(\\.[0-9]{1,2})?" data-patternmask-message="Type a number with a point, for example 3.9"/> m</p>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="advanced" show-hide="show">\n      <qti-content-body><p>For the advanced group: also name the year of the Delta Works.</p></qti-content-body>\n    </qti-feedback-block>\n  </qti-item-body>\n' +
    '  <qti-response-processing>\n    <qti-set-outcome-value identifier="ROUNDED">\n      <qti-custom-operator class="org.example.RoundHalfEven" definition="https://example.org/operators/round-half-even"><qti-variable identifier="RESPONSE"/></qti-custom-operator>\n    </qti-set-outcome-value>\n' +
    '    <qti-response-condition>\n      <qti-response-if>\n        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>\n        ' + one + '      </qti-response-if>\n    </qti-response-condition>\n' +
    '    <qti-response-condition>\n      <qti-response-if>\n        <qti-match><qti-variable identifier="LEVEL"/><qti-base-value base-type="identifier">advanced</qti-base-value></qti-match>\n' + setId('FEEDBACK', 'advanced', '        ') + '      </qti-response-if>\n    </qti-response-condition>\n  </qti-response-processing>\n' + END;

  /* 6. a question that came from another program: QTI 3.0.0, and a lot that is not right */
  var pic = function (n, alt) { return '<img src="images/gauge-' + n + '.png" alt="' + alt + '" width="120" height="80"' + (alt ? '' : ' data-qte-needs-description="true"') + '/>'; };
  var q6 = head('gauge-readings', 'Reading the tide gauge', ' lang="nl"', true) +
    '  <qti-response-declaration identifier="R1" cardinality="single" base-type="identifier">\n    <qti-correct-response><qti-value>c</qti-value></qti-correct-response>\n  </qti-response-declaration>\n' +
    resp('R2', 'single', 'identifier', ['b']) + resp('R3', 'single', 'identifier') + resp('R4', 'multiple', 'identifier', ['a', 'b']) + resp('R5', 'single', 'float', ['2.4']) +
    '  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-minimum="0" normal-maximum="5" mastery-value="6"/>\n' + fb +
    '  <qti-item-body>\n    <h1 role="banner">Reading the tide gauge</h1>\n    <p>' + pic(1, '') + ' ' + pic(2, '') + ' ' + pic(3, 'Gauge at 14:00, 2.4 m') + '</p>\n' +
    '    <qti-choice-interaction response-identifier="R1" shuffle="false" min-choices="2" max-choices="1">\n      <qti-prompt>Which gauge shows high water?</qti-prompt>\n' + choices([['a', 'Gauge 1'], ['b', 'Gauge 2'], ['b', 'Gauge 3'], ['d', '']], '      ') + '    </qti-choice-interaction>\n' +
    '    <qti-choice-interaction response-identifier="R2" shuffle="false" max-choices="2">\n      <qti-prompt>Which gauge shows low water?</qti-prompt>\n' + choices([['a', pic(4, '')], ['b', pic(5, '')], ['c', pic(6, '')]], '      ') + '    </qti-choice-interaction>\n' +
    '    <qti-choice-interaction response-identifier="R3" shuffle="false" max-choices="1">\n      <qti-prompt>At which time was picture 3 taken?</qti-prompt>\n' + choices([['a', '08:00'], ['b', '14:00'], ['b', '20:00'], ['c', '']], '      ') + '    </qti-choice-interaction>\n' +
    '    <qti-choice-interaction response-identifier="R4" shuffle="false" min-choices="3" max-choices="2">\n      <qti-prompt>Which two readings are taken at flood?</qti-prompt>\n' + choices([['a', pic(7, '')], ['b', pic(8, '')], ['c', 'Neither']], '      ') + '    </qti-choice-interaction>\n' +
    '    <p>The gauge in picture 3 reads <qti-text-entry-interaction response-identifier="R5" expected-length="4"/> m.</p>\n    <h1 role="main">After the reading</h1>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="good" show-hide="show">\n      <qti-content-body><p>All readings are right.</p></qti-content-body>\n    </qti-feedback-block>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="bad" show-hide="show">\n      <qti-content-body><p></p></qti-content-body>\n    </qti-feedback-block>\n' +
    '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="half" show-hide="show">\n      <qti-content-body><p> </p></qti-content-body>\n    </qti-feedback-block>\n' +
    '    <qti-feedback-block outcome-identifier="NOTE" identifier="x" show-hide="show">\n      <qti-content-body><p>Check the scale of the gauge.</p></qti-content-body>\n    </qti-feedback-block>\n  </qti-item-body>\n' +
    '  <qti-response-processing template="' + RPT + 'match_correct.xml"/>\n' + END;

  /* the bank: 200 short questions; a few carry one of four known problems */
  var TOPICS = ['Tides', 'Rivers', 'Dunes', 'Polders', 'Storms', 'Harbours', 'Climate', 'Soil'];
  function bankItem(i) {
    var t = TOPICS[i % 8], id = 'bank-' + String(i + 1).padStart(3, '0'), title = t + ' ' + (Math.floor(i / 8) + 1) + '.' + (i % 8 + 1), kind = i % 23 === 5 ? 'alt' : i % 31 === 7 ? 'fb' : i % 41 === 11 ? 'lang' : i % 47 === 13 ? 'minmax' : '';
    var x = head(id, title, kind === 'lang' ? '' : undefined) + resp('RESPONSE', 'single', 'identifier', ['a']) + score + (kind === 'fb' ? fb : '') + '  <qti-item-body>\n' + (kind === 'alt' ? '    <p><img src="images/' + id + '.png" alt="" width="200" height="120" data-qte-needs-description="true"/></p>\n' : '') +
      '    <qti-choice-interaction response-identifier="RESPONSE" shuffle="false"' + (kind === 'minmax' ? ' min-choices="2"' : '') + ' max-choices="1">\n      <qti-prompt>' + t + ': which statement is true?</qti-prompt>\n' + choices([['a', 'The first statement'], ['b', 'The second statement'], ['c', 'The third statement']], '      ') + '    </qti-choice-interaction>\n' +
      (kind === 'fb' ? '    <qti-feedback-block outcome-identifier="FEEDBACK" identifier="wrnog" show-hide="show">\n      <qti-content-body><p>Read the text about ' + t.toLowerCase() + ' again.</p></qti-content-body>\n    </qti-feedback-block>\n' : '') + '  </qti-item-body>\n' + (kind === 'fb' ? rightWrong() : '  <qti-response-processing template="' + RPT + 'match_correct.xml"/>\n') + END;
    return { path: 'bank/' + id + '.xml', xml: x };
  }
  var docs = [['items/high-tide.xml', q1], ['items/spring-tide.xml', q2], ['items/dike-height.xml', q3], ['items/ebb-and-flood.xml', q4], ['items/tidal-places.xml', q5], ['items/gauge-readings.xml', q6], ['items/neap-tide.xml', q7], ['items/storm-surge.xml', q8]].map(function (d) { return { path: d[0], xml: d[1] }; });
  return { docs: docs, bank: function () { var out = []; for (var i = 0; i < 200; i++) out.push(bankItem(i)); return out; } };
})();
