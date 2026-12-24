// Second, independent XSD validator (Xerces in the JDK) for spec/tools/validate-xerces.mjs.
// Unlike libxml2 it checks ID/IDREF integrity (cvc-id.1), which our own validation layer
// covers with rule IDREF-01; this validator checks that code independently.
//
// Usage (via the JDK single-file launcher):
//   java -Xss8m XercesValidate.java <catalog.xml> <root.xsd> <file>...
// Prints one JSON object per line: {"file":…,"valid":…,"errors":[…]}.
// Exit code 0 when it ran (validity is in the output), 2 on a usage or schema error.
//
//   java -Xss8m XercesValidate.java --serve <catalog.xml>
// Keeps running for many checks (the e2e tests): reads lines `<root.xsd><TAB><file>` from stdin and
// answers each with one JSON line as above. A schema is compiled once, on its first use (about 10 s).

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.xml.XMLConstants;
import javax.xml.catalog.CatalogFeatures;
import javax.xml.catalog.CatalogManager;
import javax.xml.catalog.CatalogResolver;
import javax.xml.transform.stream.StreamSource;
import javax.xml.validation.Schema;
import javax.xml.validation.SchemaFactory;
import javax.xml.validation.Validator;
import org.xml.sax.ErrorHandler;
import org.xml.sax.SAXParseException;

public class XercesValidate {
  public static void main(String[] args) {
    if (args.length == 2 && args[0].equals("--serve")) {
      serve(args[1]);
      return;
    }
    if (args.length < 3) {
      System.err.println("usage: XercesValidate <catalog.xml> <root.xsd> <file>...");
      System.exit(2);
    }
    Schema schema;
    CatalogResolver resolver;
    try {
      resolver = resolverOf(args[0]);
      SchemaFactory sf = SchemaFactory.newInstance(XMLConstants.W3C_XML_SCHEMA_NS_URI);
      sf.setResourceResolver(resolver);
      schema = sf.newSchema(new File(args[1]));
    } catch (Exception e) {
      System.err.println("schema error: " + e.getMessage());
      System.exit(2);
      return;
    }
    for (int i = 2; i < args.length; i++) System.out.println(check(schema, resolver, args[i]));
  }

  static CatalogResolver resolverOf(String catalog) {
    return CatalogManager.catalogResolver(
        CatalogFeatures.builder().with(CatalogFeatures.Feature.RESOLVE, "continue").build(),
        new File(catalog).toURI());
  }

  /** One file against one schema, as one JSON line. */
  static String check(Schema schema, CatalogResolver resolver, String file) {
    List<String> errors = new ArrayList<>();
    try {
      Validator v = schema.newValidator();
      v.setResourceResolver(resolver);
      // No external entities or DTDs from the documents (XXE, impl §6.7).
      v.setProperty(XMLConstants.ACCESS_EXTERNAL_DTD, "");
      v.setErrorHandler(new ErrorHandler() {
        public void warning(SAXParseException e) {}
        public void error(SAXParseException e) { errors.add(e.getLineNumber() + ": " + e.getMessage()); }
        public void fatalError(SAXParseException e) { errors.add(e.getLineNumber() + ": " + e.getMessage()); }
      });
      v.validate(new StreamSource(new File(file)));
    } catch (Exception e) {
      if (errors.isEmpty()) errors.add(String.valueOf(e.getMessage()));
    }
    StringBuilder sb = new StringBuilder("{\"file\":").append(json(file))
        .append(",\"valid\":").append(errors.isEmpty()).append(",\"errors\":[");
    for (int j = 0; j < errors.size(); j++) sb.append(j > 0 ? "," : "").append(json(errors.get(j)));
    return sb.append("]}").toString();
  }

  /** `--serve`: many checks in one process; each schema is compiled on its first use. */
  static void serve(String catalog) {
    CatalogResolver resolver = resolverOf(catalog);
    Map<String, Schema> schemas = new HashMap<>();
    try (BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8))) {
      for (String line; (line = in.readLine()) != null; ) {
        int tab = line.indexOf('\t');
        if (tab < 0) continue;
        String root = line.substring(0, tab);
        String file = line.substring(tab + 1);
        String answer;
        try {
          Schema schema = schemas.get(root);
          if (schema == null) {
            SchemaFactory sf = SchemaFactory.newInstance(XMLConstants.W3C_XML_SCHEMA_NS_URI);
            sf.setResourceResolver(resolver);
            schema = sf.newSchema(new File(root));
            schemas.put(root, schema);
          }
          answer = check(schema, resolver, file);
        } catch (Exception e) {
          answer = "{\"file\":" + json(file) + ",\"valid\":false,\"errors\":[" + json("schema error: " + e.getMessage()) + "]}";
        }
        System.out.println(answer);
        System.out.flush();
      }
    } catch (Exception e) {
      System.err.println("serve: " + e.getMessage());
      System.exit(2);
    }
  }

  static String json(String s) {
    StringBuilder sb = new StringBuilder("\"");
    for (char c : s.toCharArray()) {
      switch (c) {
        case '"': sb.append("\\\""); break;
        case '\\': sb.append("\\\\"); break;
        case '\n': sb.append("\\n"); break;
        case '\r': sb.append("\\r"); break;
        case '\t': sb.append("\\t"); break;
        default: if (c < 0x20) sb.append(String.format("\\u%04x", (int) c)); else sb.append(c);
      }
    }
    return sb.append('"').toString();
  }
}
