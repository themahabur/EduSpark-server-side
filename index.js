const express = require("express");
const app = express();
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const cors = require("cors");
require("dotenv").config();
const port = process.env.PORT || 3000;
var admin = require("firebase-admin");


const decoded = Buffer.from(process.env.FB_SERVICE_KEY, 'base64').toString(
  'utf-8'
)
var serviceAccount = JSON.parse(decoded)

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

app.use(express.json());
app.use(cors());

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(process.env.DB_URL, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});


const verifyJWT = async(req, res, next) => {
  const authHeader = req?.headers?.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).send({ message: "unauthorized access" });
  }
  const token = authHeader.split(" ")[1];
 
  try {
    const decodedUser = await admin.auth().verifyIdToken(token);
    req.tokenEmail = decodedUser.email;
    next();
  } catch (error) {
    return res.status(401).send({ message: "unauthorized access" });
  }
};



async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    // await client.connect();
    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });

    const db = client.db("eduSparkDB");
    const usersCollection = db.collection("users");
    const servicesCollection = db.collection("services");
    const bookingsCollection = db.collection("bookings");

    app.post("/users", async (req, res) => {
      const user = req.body;
      const result = await usersCollection.insertOne(user);
      res.send(result);
    });

    app.post("/addServices", async (req, res) => {
      const service = req.body;
      const result = await servicesCollection.insertOne(service);
      res.send(result);
    });

    app.post("/booking", async (req, res) => {
      const booking = req.body;
      const result = await bookingsCollection.insertOne(booking);
      res.send(result);
    });

    app.get("/topServices", async (req, res) => {
      const cursor = servicesCollection.find().limit(4).sort({ _id: -1 });
      const services = await cursor.toArray();
      res.send(services);
    });

    app.get("/allServices", async (req, res) => {
      const search = req?.query?.search;
      if (search) {
        const cursor = servicesCollection
          .find({ serviceName: { $regex: search, $options: "i" } })
          .sort({ _id: -1 });
        const services = await cursor.toArray();
        res.send(services);
        return;
      }
      const cursor = servicesCollection.find().sort({ _id: -1 });
      const services = await cursor.toArray();
      res.send(services);
    });

    app.get("/service/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const service = await servicesCollection.findOne(query);
      res.send(service);
    });

    app.get("/manageServices", verifyJWT, async (req, res) => {
      const email = req?.query?.email;
      const tokenEmail = req?.tokenEmail

      if (tokenEmail !== email) {
        return res.status(403).send({ message: 'Forbidden Access!' })
      }
      const query = { providerEmail: email };
      const result = await servicesCollection.find(query).sort({ _id: -1 }).toArray();
      res.send(result);
    });

    app.get("/bookedServices",verifyJWT, async (req, res) => {
      const email = req?.query?.email;
      const tokenEmail = req?.tokenEmail

      if (tokenEmail !== email) {
        return res.status(403).send({ message: 'Forbidden Access!' })
      }
      const query = { userEmail: email };
      const result = await bookingsCollection.find(query).sort({ _id: -1 }).toArray();
      res.send(result);
    })

    app.get("/serviceToDo",verifyJWT, async (req, res) => {
      const email = req?.query?.email;
      const tokenEmail = req?.tokenEmail

      if (tokenEmail !== email) {
        return res.status(403).send({ message: 'Forbidden Access!' })
      }
      const query = { providerEmail: email };
      const result = await bookingsCollection.find(query).sort({ _id: -1 }).toArray();
      res.send(result);
    })

    app.delete("/service/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await servicesCollection.deleteOne(query);
      res.send(result);
    });

    app.put("/updateServices/:id", async (req, res) => {
      const id = req.params.id;
      const service = req.body;
      const query = { _id: new ObjectId(id) };
      const options = { upsert: true };
      const updateDoc = {
        $set: {
          serviceName: service.serviceName,
          price: service.price,
          description: service.description,
          imageUrl: service.imageUrl,
          serviceArea: service.serviceArea,


        },
      };


      const result = await servicesCollection.updateOne(
        query,
        updateDoc,
        options
      );
      res.send(result);
    });

    app.patch("/service/:id", async (req, res) => {
      const id = req.params.id;
      const status = req.body.status;

      const query = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: {
          status
        },
      };

      const result = await bookingsCollection.updateOne(query, updateDoc);
      res.send(result);
    });

    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
    // );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Hello Server..");
});

app.listen(port, () => {
  console.log(`app listening on port ${port}`);
});
