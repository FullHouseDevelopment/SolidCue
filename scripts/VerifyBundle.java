import java.io.InputStream;
import java.security.CodeSigner;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;
import java.util.jar.JarFile;

// Jarsigner's non-strict success message is not sufficient: inspect every payload entry.
class VerifyBundle {
    public static void main(String[] args) throws Exception {
        String expected = args[1].replace(":", "").toLowerCase(Locale.ROOT);
        if (!expected.matches("[0-9a-f]{64}")) throw new SecurityException("Invalid certificate fingerprint");
        try (JarFile jar = new JarFile(args[0], true)) {
            Set<String> names = new HashSet<>();
            int payloads = 0;
            var entries = jar.entries();
            while (entries.hasMoreElements()) {
                var entry = entries.nextElement();
                String name = entry.getName();
                if (!names.add(name)) throw new SecurityException("Duplicate archive entry");
                if (entry.isDirectory()) continue;
                String upper = name.toUpperCase(Locale.ROOT);
                // Only JAR signature infrastructure is exempt, not arbitrary META-INF payloads.
                if (upper.equals("META-INF/MANIFEST.MF")
                    || upper.matches("META-INF/[^/]+\\.(SF|RSA|DSA|EC)")
                    || upper.matches("META-INF/SIG-[^/]+")) continue;
                try (InputStream stream = jar.getInputStream(entry)) {
                    byte[] buffer = new byte[8192];
                    while (stream.read(buffer) != -1) { /* force signature verification */ }
                }
                CodeSigner[] signers = entry.getCodeSigners();
                if (signers == null || signers.length != 1) throw new SecurityException("Unsigned or unexpected signer: " + name);
                var certificate = signers[0].getSignerCertPath().getCertificates().get(0);
                String actual = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(certificate.getEncoded()));
                if (!MessageDigest.isEqual(HexFormat.of().parseHex(expected), HexFormat.of().parseHex(actual))) {
                    throw new SecurityException("Wrong upload certificate: " + name);
                }
                payloads++;
            }
            if (payloads == 0) throw new SecurityException("Empty signed payload");
        }
    }
}
