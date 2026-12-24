
import {
  SSMClient,
  GetParameterCommand,
} from "@aws-sdk/client-ssm";


import {
  fromLoginCredentials,
} from "@aws-sdk/credential-providers";

const ssm = new SSMClient({
  region: "ap-southeast-2",
  credentials: fromLoginCredentials({
    profile: "local-dev",
  }),
});

try {
  const result = await ssm.send(
    new GetParameterCommand({
      Name: "/employee-app/dev/VITE_API_URL",
    })
  );

  const apiUrl = result.Parameter?.Value;

  if (!apiUrl) {
    throw new Error("VITE_API_URL was not found in Parameter Store");
  }

  process.stdout.write(`VITE_API_URL=${apiUrl}\n`);

} catch (error) {
  console.error("Failed to load AWS environment:", error.message);
  process.exitCode = 1;
} finally {
  ssm.destroy();
}
