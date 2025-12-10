docker-compose up -d

docker-compose ps



MinIO Web Console:

http://localhost:9001

**Access Key**: minioadmin

**Secret Key**: minioadminsecret



Test User : 
**Email:** test@example.com

**Password:** password123



**Email:** riya@gmail.com

**Password:** Riya@123

















MinIO import for copySource 

**Issue \& Solution :** 
The newer MinIO JavaScript client requires both CopyDestinationOptions for the destination AND CopySourceOptions for each source. You're missing the destination configuration. Here's the corrected code:

