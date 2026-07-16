import '../styles/globals.css';
import 'react-datepicker/dist/react-datepicker.css';
import Head from 'next/head';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function App({ Component, pageProps }) {
  return (
    <>
      <Head>
        <title>OnHand</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Navbar />
      <div className="container">
        <Component {...pageProps} />
      </div>
      <Footer />
    </>
  );
}
